import { describe, it, expect } from "vitest";
import { seedRefusal, SEED_OVERRIDE_VAR, SEED_OVERRIDE_VALUE } from "../seed-guard";

describe("seed guard", () => {
  it("allows a database on this computer", () => {
    expect(seedRefusal("postgres://u@localhost:5433/simbacasa", {})).toBeNull();
    expect(seedRefusal("postgres://u@127.0.0.1/simbacasa", {})).toBeNull();
  });

  it("refuses a remote database such as Neon", () => {
    expect(seedRefusal("postgres://u:p@ep-x.eu-central-1.aws.neon.tech/neondb", {})).toMatch(/Refusing/);
  });

  it("allows a remote test database only with the explicit override", () => {
    expect(seedRefusal("postgres://u@db.test.example/x", { [SEED_OVERRIDE_VAR]: SEED_OVERRIDE_VALUE })).toBeNull();
    expect(seedRefusal("postgres://u@db.test.example/x", { [SEED_OVERRIDE_VAR]: "yes" })).toMatch(/Refusing/);
  });

  it("refuses production outright, even locally or with the override", () => {
    expect(seedRefusal("postgres://u@localhost/x", { VERCEL_ENV: "production" })).toMatch(/production/);
    expect(seedRefusal("postgres://u@db/x", { APP_ENV: "production", [SEED_OVERRIDE_VAR]: SEED_OVERRIDE_VALUE }))
      .toMatch(/production/);
  });

  it("refuses when unset or malformed", () => {
    expect(seedRefusal(undefined, {})).toMatch(/not set/);
    expect(seedRefusal("not a url", {})).toMatch(/valid URL/);
  });
});
