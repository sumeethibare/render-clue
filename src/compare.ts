import type {
  ComparePropsOptions,
  ComparePropsResult,
  PropChange,
} from "./types";

const MAX_STRING_PREVIEW = 40;
const MAX_OBJECT_KEYS_PREVIEW = 4;
const MAX_SHALLOW_KEYS = 200;

class UnreadableValue {
  readonly message: string;

  constructor(error: unknown) {
    this.message = error instanceof Error ? error.message : String(error);
  }
}

function safeRead(
  obj: Record<string, unknown>,
  key: string | number | symbol,
): unknown {
  try {
    return (obj as Record<PropertyKey, unknown>)[key];
  } catch (error) {
    return new UnreadableValue(error);
  }
}

function hasOwn(obj: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function getEnumerableSymbols(obj: object): symbol[] {
  const symbols = Object.getOwnPropertySymbols(obj);
  if (symbols.length === 0) {
    return [];
  }
  return symbols.filter((sym) =>
    Object.prototype.propertyIsEnumerable.call(obj, sym),
  );
}

function getValueType(value: unknown): string {
  if (value instanceof UnreadableValue) {
    return "unreadable";
  }
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  return typeof value;
}

function isReferenceValue(value: unknown): boolean {
  return typeof value === "function" || (typeof value === "object" && value !== null);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function summarizeValue(value: unknown): string {
  if (value instanceof UnreadableValue) {
    return `[unreadable: ${value.message || "error"}]`;
  }
  if (value === undefined) {
    return "undefined";
  }
  if (value === null) {
    return "null";
  }

  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      return Object.is(value, -0) ? "-0" : String(value);
    case "bigint":
      return `${value.toString()}n`;
    case "symbol":
      return value.toString();
    case "string": {
      const preview =
        value.length > MAX_STRING_PREVIEW
          ? `${value.slice(0, MAX_STRING_PREVIEW - 3)}...`
          : value;
      return JSON.stringify(preview);
    }
    case "function":
      return `fn ${value.name || "anonymous"}()`;
    case "object": {
      try {
        if (Array.isArray(value)) {
          return `Array(${value.length})`;
        }
        if (value instanceof Date) {
          return Number.isNaN(value.getTime())
            ? "Date(Invalid)"
            : `Date(${value.toISOString()})`;
        }
        if (value instanceof RegExp) {
          return value.toString();
        }
        if (value instanceof Map) {
          return `Map(${value.size})`;
        }
        if (value instanceof Set) {
          return `Set(${value.size})`;
        }
        if (isPlainObject(value)) {
          const keys = Object.keys(value);
          const symbols = getEnumerableSymbols(value);
          const allKeys =
            symbols.length > 0
              ? [...keys, ...symbols.map((sym) => sym.toString())]
              : keys;
          if (allKeys.length === 0) {
            return "{}";
          }
          const shown = allKeys.slice(0, MAX_OBJECT_KEYS_PREVIEW).join(", ");
          const remaining = allKeys.length - MAX_OBJECT_KEYS_PREVIEW;
          return remaining > 0
            ? `{${shown}, ... (+${remaining})}`
            : `{${shown}}`;
        }
        const ctorName = (value as { constructor?: { name?: string } })
          .constructor?.name;
        return ctorName ? `[${ctorName}]` : "[Object]";
      } catch {
        return "[Object]";
      }
    }
    default:
      return "[unknown]";
  }
}

function isShallowEqual(prev: unknown, next: unknown): boolean | undefined {
  if (Array.isArray(prev) && Array.isArray(next)) {
    if (prev.length !== next.length) {
      return false;
    }
    if (prev.length > MAX_SHALLOW_KEYS) {
      return undefined;
    }
    for (let i = 0; i < prev.length; i += 1) {
      const prevHas = hasOwn(prev, i);
      const nextHas = hasOwn(next, i);
      if (prevHas !== nextHas) {
        return false;
      }
      if (!prevHas) {
        continue;
      }
      const prevItem = safeRead(prev as unknown as Record<string, unknown>, i);
      const nextItem = safeRead(next as unknown as Record<string, unknown>, i);
      if (
        prevItem instanceof UnreadableValue ||
        nextItem instanceof UnreadableValue
      ) {
        return undefined;
      }
      if (!Object.is(prevItem, nextItem)) {
        return false;
      }
    }
    return true;
  }

  if (isPlainObject(prev) && isPlainObject(next)) {
    const prevKeys = Object.keys(prev);
    const nextKeys = Object.keys(next);
    if (prevKeys.length !== nextKeys.length) {
      return false;
    }
    const prevSymbols = getEnumerableSymbols(prev);
    const nextSymbols = getEnumerableSymbols(next);
    if (prevSymbols.length !== nextSymbols.length) {
      return false;
    }
    if (prevKeys.length + prevSymbols.length > MAX_SHALLOW_KEYS) {
      return undefined;
    }
    let sawUnreadable = false;
    for (let i = 0; i < prevKeys.length; i += 1) {
      const key = prevKeys[i]!;
      if (!hasOwn(next, key)) {
        return false;
      }
      const prevVal = safeRead(prev, key);
      const nextVal = safeRead(next, key);
      if (
        prevVal instanceof UnreadableValue ||
        nextVal instanceof UnreadableValue
      ) {
        sawUnreadable = true;
        continue;
      }
      if (!Object.is(prevVal, nextVal)) {
        return false;
      }
    }
    for (let i = 0; i < prevSymbols.length; i += 1) {
      const sym = prevSymbols[i]!;
      if (!hasOwn(next, sym)) {
        return false;
      }
      const prevVal = safeRead(prev, sym);
      const nextVal = safeRead(next, sym);
      if (
        prevVal instanceof UnreadableValue ||
        nextVal instanceof UnreadableValue
      ) {
        sawUnreadable = true;
        continue;
      }
      if (!Object.is(prevVal, nextVal)) {
        return false;
      }
    }
    return sawUnreadable ? undefined : true;
  }

  return undefined;
}

/**
 * Creates a shallow snapshot of an object's own enumerable properties without
 * deep cloning or mutating the source object.
 */
export function snapshotProps(
  props: Record<string, unknown>,
): Record<string, unknown> {
  const snapshot = Object.create(null) as Record<string, unknown>;
  const keys = Object.keys(props);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i]!;
    snapshot[key] = safeRead(props, key);
  }
  return snapshot;
}

/**
 * Compares previous and next prop objects using `Object.is` and returns compact
 * change descriptors without retaining raw object references.
 */
export function compareProps(
  prevProps: Record<string, unknown>,
  nextProps: Record<string, unknown>,
  options: ComparePropsOptions = {},
): ComparePropsResult {
  const includeSet = options.include ? new Set(options.include) : null;
  const ignoreSet = options.ignore ? new Set(options.ignore) : null;

  const keySet = new Set<string>([
    ...Object.keys(prevProps),
    ...Object.keys(nextProps),
  ]);
  const sortedKeys = Array.from(keySet).sort();

  const changes: PropChange[] = [];
  const ignoredKeys: string[] = [];
  let trackedCount = 0;

  for (let i = 0; i < sortedKeys.length; i += 1) {
    const key = sortedKeys[i]!;
    const excludedByInclude = includeSet !== null && !includeSet.has(key);
    const excludedByIgnore = ignoreSet !== null && ignoreSet.has(key);

    if (excludedByInclude || excludedByIgnore) {
      ignoredKeys.push(key);
      continue;
    }

    trackedCount += 1;

    const prevExists = hasOwn(prevProps, key);
    const nextExists = hasOwn(nextProps, key);

    if (!prevExists && nextExists) {
      const nextVal = safeRead(nextProps, key);
      changes.push({
        key,
        kind: "added",
        previousType: "undefined",
        nextType: getValueType(nextVal),
        previousSummary: "(absent)",
        nextSummary: summarizeValue(nextVal),
        note:
          nextVal instanceof UnreadableValue
            ? "prop was added (getter threw while reading)"
            : "prop was added",
      });
      continue;
    }

    if (prevExists && !nextExists) {
      const prevVal = safeRead(prevProps, key);
      changes.push({
        key,
        kind: "removed",
        previousType: getValueType(prevVal),
        nextType: "undefined",
        previousSummary: summarizeValue(prevVal),
        nextSummary: "(absent)",
        note:
          prevVal instanceof UnreadableValue
            ? "prop was removed (getter threw while reading)"
            : "prop was removed",
      });
      continue;
    }

    const prevVal = safeRead(prevProps, key);
    const nextVal = safeRead(nextProps, key);

    if (prevVal instanceof UnreadableValue || nextVal instanceof UnreadableValue) {
      if (
        prevVal instanceof UnreadableValue &&
        nextVal instanceof UnreadableValue &&
        prevVal.message === nextVal.message
      ) {
        continue;
      }
      changes.push({
        key,
        kind: "value-changed",
        previousType: getValueType(prevVal),
        nextType: getValueType(nextVal),
        previousSummary: summarizeValue(prevVal),
        nextSummary: summarizeValue(nextVal),
        note: "property getter threw while reading",
      });
      continue;
    }

    if (Object.is(prevVal, nextVal)) {
      continue;
    }

    const previousType = getValueType(prevVal);
    const nextType = getValueType(nextVal);
    const previousSummary = summarizeValue(prevVal);
    const nextSummary = summarizeValue(nextVal);

    if (isReferenceValue(prevVal) && isReferenceValue(nextVal)) {
      const shallowEqual = isShallowEqual(prevVal, nextVal);
      let note: string;
      if (typeof prevVal === "function" && typeof nextVal === "function") {
        note = "new function reference";
      } else if (shallowEqual === true) {
        note = Array.isArray(prevVal)
          ? "new array reference with shallowly equal items"
          : "new object reference with shallowly equal properties";
      } else if (shallowEqual === false) {
        note = "new reference with different shallow contents";
      } else {
        note = "new reference";
      }

      const change: PropChange = {
        key,
        kind: "reference-changed",
        previousType,
        nextType,
        previousSummary,
        nextSummary,
        note,
      };
      if (shallowEqual !== undefined) {
        change.shallowEqual = shallowEqual;
      }
      changes.push(change);
      continue;
    }

    let note = "value changed";
    if (previousType !== nextType) {
      note = `type changed from ${previousType} to ${nextType}`;
    } else if (
      typeof prevVal === "number" &&
      typeof nextVal === "number" &&
      prevVal === nextVal
    ) {
      note = "signed zero changed (detected by Object.is)";
    }

    changes.push({
      key,
      kind: "value-changed",
      previousType,
      nextType,
      previousSummary,
      nextSummary,
      note,
    });
  }

  return {
    changes,
    trackedCount,
    changedCount: changes.length,
    ignoredKeys,
  };
}
