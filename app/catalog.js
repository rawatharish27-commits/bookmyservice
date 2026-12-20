export const cities = ["Mumbai", "Palwal", "Hodal", "Ballabhgarh", "Faridabad"];
export const region = (city) => (city === "Mumbai" ? "Maharashtra" : "Haryana");
export const services = {
  "air-conditioner": "AC service & repair",
  plumber: "Plumbing",
  electrician: "Electrical work",
  "water-purifier": "RO & water purifier",
  "washing-machine": "Washing machine repair",
  refrigerator: "Refrigerator repair",
  geyser: "Geyser service",
  "tv-repair": "TV repair",
  "water-tank-cleaning": "Water tank cleaning",
  "kitchen-appliances": "Kitchen appliances",
  "movers-and-packers": "Moving & packing",
};
export const times = ["09:00", "11:00", "13:00", "15:00", "17:00"];
export function day(offset = 0) {
  return new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const nextStatus = {
  Requested: "Confirmed",
  Confirmed: "In progress",
  "In progress": "Completed",
};

export const pageSize = 20;
export const statuses = [
  "All",
  ...Object.keys(nextStatus),
  "Completed",
  "Cancelled",
];
export function validSlot(date, time) {
  return (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= day() &&
    date <= day(30) &&
    times.includes(time) &&
    new Date(date + "T00:00Z").toJSON()?.slice(0, 10) === date &&
    Date.parse(date + "T" + time + ":00+05:30") > Date.now()
  );
}
export const visitStarted = (job) =>
  Date.now() >= Date.parse(job.date + "T" + job.time + ":00+05:30");
