import pride from "./pride-city-assignments.json";

const hosts = new Map(pride.map(lion => [lion.homeCity, lion]));
const seekers = new Map(pride.map(lion => [lion.searchCity, lion]));

export function cityCharacters(city: string) {
  const host = hosts.get(city) ?? pride[0];
  const seeker = seekers.get(city) ?? (host === pride[0] ? pride[1] : pride[0]);
  return { host, seeker };
}
