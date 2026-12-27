import { eq, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { housingRequests, listings, users } from "@/db/schema";
import { liveOfferFilter, liveSearchFilter } from "./post-discovery";
import { todayInBerlin } from "./dates";
import { insightsPeriod } from "./hq-insights-period";

type Period = ReturnType<typeof insightsPeriod>;

export async function communityInsights(period: Period) {
  const db = getDb();
  const raw = getSql();
  const [offers, searches, [community], activity, [connectionTimes], [marketplace]] = await Promise.all([
    db.select({ city: listings.city, country: listings.country, count: sql<number>`count(*)::int` }).from(listings)
      .innerJoin(users, eq(users.id, listings.hostId)).where(liveOfferFilter()).groupBy(listings.city, listings.country),
    db.select({ city: housingRequests.city, country: housingRequests.country, count: sql<number>`count(*)::int` }).from(housingRequests)
      .innerJoin(users, eq(users.id, housingRequests.seekerId)).where(liveSearchFilter()).groupBy(housingRequests.city, housingRequests.country),
    raw`select
      count(*) filter (where member_status='member' and not is_banned)::int as approved,
      count(*) filter (where member_status='member' and id_check_status='verified' and not is_banned
        and (not community_activation_required or community_activated_at is not null))::int as verified,
      count(*) filter (where member_status='pending' and join_requested_at is not null and not is_banned)::int as pending,
      count(*) filter (where member_status='pending' and join_requested_at is not null
        and account_email_verified_at is null and not is_banned)::int as awaiting_email,
      count(*) filter (where member_status='pending' and join_requested_at is not null
        and id_check_status is distinct from 'verified' and not is_banned)::int as awaiting_identity,
      count(*) filter (where member_status='member' and community_activation_required and community_activated_at is null
        and not is_banned)::int as awaiting_activation,
      count(*) filter (where member_status='member' and id_check_status='verified' and not is_banned)::int as verified_members
      from users`,
    raw`with confirmed as (
      select min(created_at) as at from stays where cancelled_at is null and not denied and guest_id is not null
      group by coalesce(arrangement_id::text, 'historical:' || id::text)
    ), events as (
      select 'Applications' as label, join_requested_at as at from users
      union all select 'Approvals', coalesce(community_approved_at, case when member_status='member' then reviewed_at end) from users
      union all select 'Email verified', account_email_verified_at from users where join_requested_at is not null
      union all select 'Identity verified', id_checked_at from users where id_check_status='verified'
      union all select 'Accounts activated', community_activated_at from users
      union all select 'Offers published', coalesce(p.first, to_timestamp(l.created_at / 1000.0))
        from listings l left join (
          select post_id, min(published_at) as first from listing_publication_entitlements where kind='offer' group by post_id
        ) p on p.post_id=l.id where l.status<>'draft' or p.first is not null
      union all select 'Searches published', coalesce(p.first, to_timestamp(s.created_at / 1000.0))
        from housing_requests s left join (
          select post_id, min(published_at) as first from listing_publication_entitlements where kind='search' group by post_id
        ) p on p.post_id=s.id
      union all select 'Confirmed connections', at from confirmed
    )
    select label, to_char(at at time zone 'Europe/Berlin', 'YYYY-MM-DD') as day, count(*)::int as count
    from events where at >= (${period.previous}::date::timestamp at time zone 'Europe/Berlin')
      and at < (${period.next}::date::timestamp at time zone 'Europe/Berlin')
    group by 1, 2 order by 2, 1`,
    raw`with confirmed as (
      select min(s.created_at) as at, min(l.created_at) as published
      from stays s left join listings l on l.id=s.listing_id
      where s.cancelled_at is null and not s.denied and s.guest_id is not null
      group by coalesce(s.arrangement_id::text, 'historical:' || s.id::text)
    ), durations as (
      select (extract(epoch from at) - published / 1000.0) / 86400 as days from confirmed
      where published is not null and at >= to_timestamp(published / 1000.0)
        and at >= (${period.start}::date::timestamp at time zone 'Europe/Berlin')
        and at < (${period.next}::date::timestamp at time zone 'Europe/Berlin')
    ) select count(*)::int as samples, avg(days)::float as mean,
      percentile_cont(0.5) within group (order by days) as median from durations`,
    raw`select
      (select count(*)::int from listings l where status='published' and l.open_ended_start_day IS NULL and not exists
        (select 1 from availability_blocks a where a.listing_id=l.id and a.end_day > ${todayInBerlin()})) as expired_offers,
      (select count(*)::int from housing_requests where status='expired' or (status in ('open','paused') and check_out <= ${todayInBerlin()})) as expired_searches,
      (select count(*)::int from listings where status in ('hidden','archived')) as hidden_or_archived,
      (select count(*)::int from housing_requests where status='closed') as closed_searches,
      (select count(*)::int from housing_requests where status='open' and check_out > ${todayInBerlin()}
        and jsonb_typeof(covered_periods)='array' and covered_periods <> '[]'::jsonb) as partial_searches,
      (select count(*)::int from listings l where l.status='published' and exists
        (select 1 from availability_blocks a where a.listing_id=l.id and a.end_day > ${todayInBerlin()})
        and exists (select 1 from stays s where s.listing_id=l.id and s.cancelled_at is null and not s.denied and s.guest_id is not null)) as partial_offers`,
  ]);
  const cities = new Map<string, { city: string; country: string; offers: number; searches: number }>();
  for (const [kind, rows] of [["offers", offers], ["searches", searches]] as const) {
    for (const row of rows) {
      const key = JSON.stringify([row.city.trim().toLowerCase(), row.country]);
      const city = cities.get(key) ?? { city: row.city, country: row.country, offers: 0, searches: 0 };
      city[kind] += row.count;
      cities.set(key, city);
    }
  }
  return { community, activity, connectionTimes, marketplace, cities: [...cities.values()].sort((a, b) => b.offers + b.searches - a.offers - a.searches),
    offers: offers.reduce((total,row) => total + row.count, 0), searches: searches.reduce((total,row) => total + row.count, 0) };
}

export async function membershipInsights(period: Period) {
  const db = getSql();
  const [[current], events, receipts] = await Promise.all([
    db`select
      count(*) filter (where billing_interval='month')::int as monthly,
      count(*) filter (where billing_interval='year')::int as annual,
      coalesce(sum(case when billing_interval='year' then contribution_cents / 12.0 else contribution_cents end),0)::float as monthly_cents
      from membership_billing where status = 'active' and starts_at <= now()
      and subscription_id is not null and coalesce(cancel_at, renewal_at) > now()`,
    db`select kind, count(distinct event_key)::int as count from (
      select case when kind='invoice.payment_failed' and details->>'invoiceId' is not null
        then 'Failed invoice' when kind='cancel' then 'Cancellation scheduled' when kind='cancellation-refund' then 'Confirmed cancellation refund' else kind end as kind,
        case when kind='invoice.payment_failed' then coalesce(details->>'invoiceId',key) else key end as event_key
        from membership_billing_events where (kind in ('invoice.payment_failed','cancel','membership-invoice')
          or (kind='cancellation-refund' and details->>'status'='succeeded')) and created_at >= (${period.start}::date::timestamp at time zone 'Europe/Berlin')
        and created_at < (${period.next}::date::timestamp at time zone 'Europe/Berlin')
      union all select 'New subscription confirmation', key from membership_billing_mail
        where kind='contract' and period_at >= (${period.start}::date::timestamp at time zone 'Europe/Berlin')
        and period_at < (${period.next}::date::timestamp at time zone 'Europe/Berlin')
    ) events where event_key is not null group by kind`,
    db`select source, upper(currency) as currency, count(*)::int as count, sum(amount_cents)::float as cents
      from publishing_memberships
      where created_at >= (${period.start}::date::timestamp at time zone 'Europe/Berlin')
      and created_at < (${period.next}::date::timestamp at time zone 'Europe/Berlin')
      and source in ('payment','voluntary_contribution') and amount_cents is not null and currency is not null
      group by 1, 2`,
  ]);
  return { current, events, receipts };
}

/** Posts visitors can find right now, counted the same way for Overview and Insights. */
export async function activePostCounts(): Promise<[number, number]> {
  const db = getDb();
  const total = { count: sql<number>`count(*)::int` };
  const [[offers], [searches]] = await Promise.all([
    db.select(total).from(listings).innerJoin(users, eq(users.id, listings.hostId)).where(liveOfferFilter()),
    db.select(total).from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId)).where(liveSearchFilter()),
  ]);
  return [offers.count, searches.count];
}
