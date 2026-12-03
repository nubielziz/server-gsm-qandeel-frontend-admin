// Service types and their words, shared by every feature that names them (orders, the catalog, the shop content, suppliers).
// They live below the features so that no feature has to load another one only to print "IMEI": the features import each
// other in a circle (orders reads suppliers, suppliers reads the shop content, the shop content names service types), and a
// value read from a feature that is still loading is undefined.

/** The five kinds of service the API knows. A `rent` service behaves exactly as a `server` one (decision 049). */
export type ServiceType = 'imei' | 'server' | 'remote' | 'file' | 'rent';

/** Service types as the console spells them (the API sends them in lower case). */
export const TYPE_LABEL: Readonly<Record<ServiceType, string>> = {
  imei: 'IMEI',
  server: 'Server',
  remote: 'Remote',
  file: 'File',
  rent: 'Rent',
};

/** The five kinds, in the order the console lists them everywhere. */
export const SERVICE_TYPES: readonly ServiceType[] = ['imei', 'server', 'remote', 'file', 'rent'];

/**
 * The kinds a supplier can have. A supplier has no rent kind (it sells IMEI, server, remote and file services), so a menu that picks
 * "the supplier's kind" (Suppliers, Add from) never offers rent: it would promise services that cannot exist.
 */
export const SUPPLIER_KINDS: readonly ServiceType[] = SERVICE_TYPES.filter((type) => type !== 'rent');

/**
 * The types the `hiddenServiceTypes` setting names, from its raw value: known types only, each once, in the order of
 * {@link SERVICE_TYPES}. Anything that is not a list gives none (a key the server never set means no type is hidden).
 */
export function hiddenServiceTypesOf(value: unknown): ServiceType[] {
  return Array.isArray(value) ? SERVICE_TYPES.filter((type) => value.includes(type)) : [];
}

/**
 * The types that stay on show once `hidden` ones are left out. The server never lets the last type go, but if a list ever hides them
 * all, every type stays: hiding is a convenience, never a lock.
 */
export function shownServiceTypes(hidden: readonly ServiceType[]): readonly ServiceType[] {
  const shown = SERVICE_TYPES.filter((type) => !hidden.includes(type));
  return shown.length > 0 ? shown : SERVICE_TYPES;
}
