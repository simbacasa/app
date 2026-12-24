import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { exploreDestination } from "@/lib/noticeglobe-destinations";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

describe.skipIf(!hasTestDatabase)("regions in Explore", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const host = "itest_region_host";
  const providers = ["itest-region:lagos", "itest-region:lisbon"];
  const clean = async () => { await cleanup(db); await db`delete from listing_cities where provider_id = any(${providers})`; };

  beforeAll(async () => {
    await clean();
    await createUser(db, host);
    for (const [provider, name, lat, lng] of [[providers[0], "Lagos", 37.103, -8.673], [providers[1], "Lisbon", 38.708, -9.137]] as const) {
      await db`insert into listing_cities (provider_id,name,country,lat,lng) values (${provider},${name},'PT',${lat},${lng})`;
      const offer = await createListing(db, host, "published");
      await db`update listings set city=${name}, country='PT' where id=${offer}`;
    }
    const search = await createRequest(db, host, "open");
    await db`update housing_requests set city='Aljezur', country='PT', city_lat=37.315, city_lng=-8.804 where id=${search}`;
    await db`insert into housing_request_periods (request_id,kind,ordinal,start_day,end_day)
      select id,'requested',1,check_in,check_out from housing_requests where id=${search} on conflict do nothing`;
  });
  afterAll(async () => { await clean(); await db.end(); });

  it("collects the posted places inside a region and leaves out the rest", async () => {
    const algarve = await exploreDestination("Algarve", "PT");
    expect(algarve).toMatchObject({ name: "Algarve", country: "PT", kind: "region" });
    expect(algarve!.locations.map(place => place.names)).toEqual([["Aljezur"], ["Lagos"]]);
    expect((await exploreDestination("Crete", "GR"))!.locations).toEqual([]);
  });

  it("still knows the NoticeGlobe destinations", async () => {
    expect(await exploreDestination("Berlin", "DE")).toMatchObject({ name: "Berlin", kind: "city" });
    expect(await exploreDestination("Lagos", "PT")).toBeUndefined();
  });
});
