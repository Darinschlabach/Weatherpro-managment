export const crewIds = ["walls-1", "walls-2", "attic", "prep", "foam-1", "foam-2", "foam-3"] as const;

export type CrewId = (typeof crewIds)[number];

export function isCrewId(value: string): value is CrewId {
  return (crewIds as readonly string[]).includes(value);
}
