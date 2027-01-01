/**
 * Unified formatter for macro calendar numerical values with scale and unit.
 * Conforms to P2-T07.5.
 * Examples:
 *   formatEventValue(3.97, "M", null) -> "3.97M"
 *   formatEventValue(0.2, null, "%")  -> "0.2%"
 */

export function formatEventValue(
  value: number | string | null | undefined,
  scale?: string | null,
  unit?: string | null
): string {
  if (value === null || value === undefined || value === "") {
    return "--";
  }

  const numStr = String(value);
  const s = scale ? scale.trim() : "";
  const u = unit ? unit.trim() : "";

  if (u === "%" || s === "%") {
    if (numStr.endsWith("%")) {
      return numStr;
    }
    return `${numStr}%`;
  }

  if (s && u) {
    return `${numStr}${s} ${u}`;
  }
  if (s) {
    return `${numStr}${s}`;
  }
  if (u) {
    return `${numStr}${u.startsWith("$") ? "" : " "}${u}`;
  }

  return numStr;
}
