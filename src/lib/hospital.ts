import type { Hospital } from "@/types";

/**
 * Builds a de-duplicated, human-readable location string from a hospital's
 * structured location (falling back to the free-text address).
 */
export function getHospitalLocationText(hospital: Hospital): string {
  const location = hospital.location;
  return [
    location?.building,
    location?.road,
    location?.area,
    location?.thana,
    location?.upazila,
    location?.city,
    location?.landmark,
    location?.postalCode,
    hospital.addr,
  ]
    .filter((part): part is string => Boolean(part?.trim()))
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join(", ");
}

/**
 * Returns a safe Google Maps URL for a hospital. Uses the admin-entered map
 * link when it is a valid http(s) URL, otherwise falls back to coordinates
 * when available, otherwise to a search for the hospital name and address.
 */
export function getHospitalMapUrl(hospital: Hospital): string {
  if (hospital.location?.mapUrl) {
    try {
      const mapUrl = new URL(hospital.location.mapUrl);
      if (mapUrl.protocol === "https:" || mapUrl.protocol === "http:") {
        return mapUrl.toString();
      }
    } catch {
      // Fall back to a search URL when an admin-entered map link is invalid.
    }
  }
  const { latitude, longitude } = hospital.location ?? {};
  const query =
    latitude !== undefined && longitude !== undefined
      ? `${latitude},${longitude}`
      : [hospital.name, getHospitalLocationText(hospital), hospital.dist]
          .filter(Boolean)
          .join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
