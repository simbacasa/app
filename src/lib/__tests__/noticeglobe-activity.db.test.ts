import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { noticeGlobeCities, noticeGlobeCityActivity } from "@/lib/noticeglobe";
import { newestCovers, recentHomes } from "@/lib/showcase";
import { exploreHomes } from "@/lib/explore";
import { loadSharedPost } from "@/lib/shared-posts";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

describe.skipIf(!hasTestDatabase)("NoticeGlobe city activity", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const city = { name: "Synthetic Coast", country: "DE" };
  const host = "itest_globe_host";
  const inactive = "itest_globe_inactive";
  beforeAll(async () => {
    await cleanup(db);
    await createUser(db, host);
    await createUser(db, inactive, { idCheckStatus: "submitted" });
    for (const [owner, status] of [[host, "published"], [host, "draft"], [host, "hidden"], [inactive, "published"]]) {
      const offer = await createListing(db, owner, status);
      await db`update listings set city=${city.name} where id=${offer}`;
    }
    for (const nights of [2, 45, 365]) {
      const offer = await createListing(db, host, "published");
      await db`update listings set city='Duration Test City' where id=${offer}`;
      await db`update availability_blocks set end_day=start_day+${nights} where listing_id=${offer}`;
      const search = await createRequest(db, host, "open");
      await db`update housing_requests set city='Duration Test City', country='DE', check_out=check_in+${nights} where id=${search}`;
      await db`delete from housing_request_periods where request_id=${search}`;
      await db`insert into housing_request_periods (request_id,kind,ordinal,start_day,end_day)
        select id,'requested',1,check_in,check_out from housing_requests where id=${search}`;
    }
    const expired = await createListing(db, host, "published");
    await db`update listings set city=${city.name} where id=${expired}`;
    await db`update availability_blocks set start_day=0, end_day=1 where listing_id=${expired}`;
    for (const [owner, status] of [[host, "open"], [host, "found"], [host, "closed"], [inactive, "open"]]) {
      const search = await createRequest(db, owner, status);
      await db`update housing_requests set city=${city.name}, country=${city.country} where id=${search}`;
      await db`insert into housing_request_periods (request_id,kind,ordinal,start_day,end_day)
        select id,'requested',1,check_in,check_out from housing_requests where id=${search} on conflict do nothing`;
    }
  });
  afterAll(async () => {
    await cleanup(db);
    await db.end();
  });
  it("includes short, medium and long stays in both city totals", async () => {
    expect(await noticeGlobeCityActivity({ ...city, name: "Duration Test City" })).toEqual({ homes: 3, searches: 3 });
  });

  it("names the photo on the first home's card, also for a place made of several towns", async () => {
    const place = (...names: string[]) => ({ country: "DE", locations: names.map(name => ({ names: [name] })) });
    const [newest, older] = await recentHomes(5, undefined, true, { name: "Duration Test City", country: "DE" });
    await db`insert into listing_photos (listing_id, r2_key, sort_order, created_at) values (${older.id}, 'older.jpg', 0, 1)`;
    expect((await newestCovers())(place("Duration Test City"))).toBeUndefined();
    await db`insert into listing_photos (listing_id, r2_key, sort_order, created_at) values (${newest.id}, 'second.jpg', 1, 1), (${newest.id}, 'first.jpg', 0, 1)`;
    const coverOf = await newestCovers();
    expect(coverOf(place("Duration Test City"))).toBe("first.jpg");
    expect(coverOf(place(city.name, "duration test city"))).toBe((await recentHomes(1, undefined, true, { ...city, names: [city.name, "Duration Test City"] }))[0].coverPhotoKey ?? undefined);
    expect(coverOf({ ...place("Duration Test City"), country: "FR" })).toBeUndefined();
  });

  it("counts eligible activity without fetching photographs, including one-category and empty cities", async () => {
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 1, searches: 1 });
    const areas = await noticeGlobeCities();
    expect(areas.find(place => place.name === city.name)).toMatchObject({ homes: 1, searches: 1 });
    const [photoFree] = await recentHomes(5, undefined, true, city);
    expect(photoFree).toMatchObject({ city: city.name, coverPhotoKey: null });
    expect((await exploreHomes()).find(home => home.id === photoFree.id)?.coverPhotoKey).toBeNull();
    await db`update listings set allow_public_sharing=true where id=${photoFree.id}`;
    expect(await loadSharedPost("offer", photoFree.id)).toMatchObject({ city: city.name, cover: null });
    await db`update housing_requests set status='found' where city=${city.name}`;
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 1, searches: 0 });
    expect(await noticeGlobeCityActivity({ ...city, name: "Synthetic Empty City" })).toEqual({ homes: 0, searches: 0 });
  });
});
