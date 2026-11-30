/** Next's page search params (a value may repeat); the first value, or null. */
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function param(searchParams: SearchParams, key: string): Promise<string | null> {
  const v = (await searchParams)[key];
  return (Array.isArray(v) ? v[0] : v) ?? null;
}
