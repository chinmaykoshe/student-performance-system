const crypto = require('crypto');
const {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  Timestamp
} = require('firebase/firestore');
const { getDb, getCollectionName } = require('./firebase');

const modelsByName = new Map();

const generateId = () => crypto.randomBytes(12).toString('hex');

const isPlainObject = (val) =>
  val !== null &&
  typeof val === 'object' &&
  !Array.isArray(val) &&
  !(val instanceof Date) &&
  !(val instanceof RegExp) &&
  !(val instanceof Timestamp);

const normalizeId = (val) => {
  if (val === null || val === undefined) return val;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val._id !== undefined) return String(val._id);
  if (typeof val === 'object' && typeof val.toHexString === 'function') return val.toHexString();
  if (typeof val === 'object' && typeof val.toString === 'function' && val.toString !== Object.prototype.toString) {
    return val.toString();
  }
  return String(val);
};

// Recursively convert Firestore Timestamps back into JS Date instances
const deserializeFromFirestore = (val) => {
  if (val === null || val === undefined) return val;
  if (val instanceof Timestamp) return val.toDate();
  if (typeof val === 'object' && typeof val.toDate === 'function') return val.toDate();
  if (Array.isArray(val)) return val.map(deserializeFromFirestore);
  if (isPlainObject(val)) {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = deserializeFromFirestore(v);
    }
    return out;
  }
  return val;
};

// Recursively remove undefined values and convert Mongoose-like IDs for Firestore
const serializeForFirestore = (val) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (val instanceof Date) return val;
  if (val instanceof Timestamp) return val;
  if (Array.isArray(val)) {
    return val
      .map(serializeForFirestore)
      .filter((item) => item !== undefined);
  }
  if (typeof val === 'object' && typeof val.toHexString === 'function') {
    return val.toHexString();
  }
  if (isPlainObject(val)) {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (k.startsWith('__')) continue;
      const serialized = serializeForFirestore(v);
      if (serialized !== undefined) {
        out[k] = serialized;
      }
    }
    return out;
  }
  return val;
};

const getByPath = (obj, fieldPath) => {
  if (!obj || !fieldPath) return undefined;
  const parts = fieldPath.split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
};

const setByPath = (obj, fieldPath, value) => {
  const parts = fieldPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!isPlainObject(cur[p])) {
      cur[p] = {};
    }
    cur = cur[p];
  }
  cur[parts[parts.length - 1]] = value;
};

const deleteByPath = (obj, fieldPath) => {
  const parts = fieldPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (!isPlainObject(cur[p])) return;
    cur = cur[p];
  }
  delete cur[parts[parts.length - 1]];
};

const toComparableValue = (v) => {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'object' && v !== null) {
    if (v instanceof Timestamp) return v.toDate().getTime();
    if (typeof v.toDate === 'function') return v.toDate().getTime();
    if (v._id !== undefined) return String(v._id);
    if (typeof v.toHexString === 'function') return v.toHexString();
  }
  return v;
};

const valuesEqual = (a, b) => {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) {
    return a == null && b == null;
  }
  const ca = toComparableValue(a);
  const cb = toComparableValue(b);
  if (ca === cb) return true;
  if (typeof ca === 'string' && typeof cb === 'string') return ca === cb;
  if (typeof ca === 'number' && typeof cb === 'number') return ca === cb;
  if ((typeof ca === 'string' && typeof cb === 'object') || (typeof cb === 'string' && typeof ca === 'object')) {
    return normalizeId(a) === normalizeId(b);
  }
  return String(ca) === String(cb);
};

const matchesCondition = (fieldVal, cond, fullParent) => {
  if (cond instanceof RegExp) {
    if (Array.isArray(fieldVal)) return fieldVal.some((item) => cond.test(String(item || '')));
    return fieldVal !== null && fieldVal !== undefined && cond.test(String(fieldVal));
  }

  if (isPlainObject(cond)) {
    const keys = Object.keys(cond);
    const hasOperator = keys.some((k) => k.startsWith('$'));
    if (hasOperator) {
      for (const op of keys) {
        const expected = cond[op];
        switch (op) {
          case '$eq':
            if (Array.isArray(fieldVal)) {
              if (!fieldVal.some((v) => valuesEqual(v, expected))) return false;
            } else if (!valuesEqual(fieldVal, expected)) {
              return false;
            }
            break;
          case '$ne':
            if (Array.isArray(fieldVal)) {
              if (fieldVal.some((v) => valuesEqual(v, expected))) return false;
            } else if (valuesEqual(fieldVal, expected)) {
              return false;
            }
            break;
          case '$gt': {
            if (fieldVal === null || fieldVal === undefined) return false;
            if (!(toComparableValue(fieldVal) > toComparableValue(expected))) return false;
            break;
          }
          case '$gte': {
            if (fieldVal === null || fieldVal === undefined) return false;
            if (!(toComparableValue(fieldVal) >= toComparableValue(expected))) return false;
            break;
          }
          case '$lt': {
            if (fieldVal === null || fieldVal === undefined) return false;
            if (!(toComparableValue(fieldVal) < toComparableValue(expected))) return false;
            break;
          }
          case '$lte': {
            if (fieldVal === null || fieldVal === undefined) return false;
            if (!(toComparableValue(fieldVal) <= toComparableValue(expected))) return false;
            break;
          }
          case '$in': {
            if (!Array.isArray(expected)) return false;
            if (Array.isArray(fieldVal)) {
              if (!fieldVal.some((item) => expected.some((exp) => valuesEqual(item, exp)))) return false;
            } else if (!expected.some((exp) => valuesEqual(fieldVal, exp))) {
              return false;
            }
            break;
          }
          case '$nin': {
            if (!Array.isArray(expected)) return false;
            if (Array.isArray(fieldVal)) {
              if (fieldVal.some((item) => expected.some((exp) => valuesEqual(item, exp)))) return false;
            } else if (expected.some((exp) => valuesEqual(fieldVal, exp))) {
              return false;
            }
            break;
          }
          case '$exists': {
            const exists = fieldVal !== undefined;
            if (Boolean(expected) !== exists) return false;
            break;
          }
          case '$regex': {
            const flags = cond.$options || '';
            const regex = expected instanceof RegExp ? expected : new RegExp(expected, flags);
            if (Array.isArray(fieldVal)) {
              if (!fieldVal.some((item) => regex.test(String(item || '')))) return false;
            } else if (fieldVal === null || fieldVal === undefined || !regex.test(String(fieldVal))) {
              return false;
            }
            break;
          }
          case '$options':
            // Handled alongside $regex
            break;
          default:
            break;
        }
      }
      return true;
    }
  }

  // Direct equality (supports array containment like { enrolledSubjects: subjectId })
  if (Array.isArray(fieldVal) && !Array.isArray(cond)) {
    return fieldVal.some((item) => valuesEqual(item, cond));
  }
  if (fullParent && Array.isArray(cond)) {
    return JSON.stringify(fieldVal) === JSON.stringify(cond);
  }
  return valuesEqual(fieldVal, cond);
};

const matchesFilter = (docObj, filter) => {
  if (!filter || Object.keys(filter).length === 0) return true;

  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(cond) || !cond.some((sub) => matchesFilter(docObj, sub))) {
        return false;
      }
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(cond) || !cond.every((sub) => matchesFilter(docObj, sub))) {
        return false;
      }
      continue;
    }
    const fieldVal = getByPath(docObj, key);
    if (!matchesCondition(fieldVal, cond, docObj)) {
      return false;
    }
  }

  return true;
};

const parseSelectSpec = (selectSpec) => {
  if (!selectSpec) return null;
  const tokens = Array.isArray(selectSpec)
    ? selectSpec
    : String(selectSpec).trim().split(/\s+/).filter(Boolean);

  const include = new Set();
  const exclude = new Set();
  const forceInclude = new Set();

  for (const raw of tokens) {
    if (raw.startsWith('+')) {
      forceInclude.add(raw.slice(1));
    } else if (raw.startsWith('-')) {
      exclude.add(raw.slice(1));
    } else {
      include.add(raw);
    }
  }

  return { include, exclude, forceInclude };
};

const parseSortSpec = (sortSpec) => {
  if (!sortSpec) return [];
  if (typeof sortSpec === 'string') {
    return sortSpec
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((field) =>
        field.startsWith('-')
          ? { field: field.slice(1), dir: -1 }
          : { field, dir: 1 }
      );
  }
  if (isPlainObject(sortSpec)) {
    return Object.entries(sortSpec).map(([field, dir]) => ({
      field,
      dir: dir === -1 || dir === 'desc' || dir === 'descending' ? -1 : 1
    }));
  }
  return [];
};

const applySort = (items, sortEntries) => {
  if (!sortEntries.length) return items;
  return items.sort((a, b) => {
    for (const { field, dir } of sortEntries) {
      const av = toComparableValue(getByPath(a, field));
      const bv = toComparableValue(getByPath(b, field));
      if (av === bv) continue;
      if (av === undefined || av === null) return 1 * dir;
      if (bv === undefined || bv === null) return -1 * dir;
      if (typeof av === 'string' && typeof bv === 'string') {
        return av.localeCompare(bv) * dir;
      }
      return (av < bv ? -1 : 1) * dir;
    }
    return 0;
  });
};

const applyFieldModifiers = (value, def) => {
  if (value === undefined || value === null) return value;
  if (def.type === 'ObjectId' || def.ref) {
    return normalizeId(value);
  }
  if (def.type === Date) {
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed;
  }
  if (def.type === Number && typeof value === 'string' && value.trim() !== '') {
    const num = Number(value);
    if (!Number.isNaN(num)) return num;
  }
  if (def.type === Boolean && typeof value === 'string') {
    if (value === 'true') return true;
    if (value === 'false') return false;
  }
  if (def.type === String) {
    let str = typeof value === 'string' ? value : String(value);
    if (def.trim) str = str.trim();
    if (def.lowercase) str = str.toLowerCase();
    if (def.uppercase) str = str.toUpperCase();
    return str;
  }
  return value;
};

const isRequiredDef = (def) => {
  if (!def || def.required === undefined) return { required: false };
  if (Array.isArray(def.required)) {
    return { required: Boolean(def.required[0]), message: def.required[1] };
  }
  return { required: Boolean(def.required) };
};

const getBoundMessage = (bound, fallback) =>
  Array.isArray(bound) ? bound[1] || fallback : fallback;

const applyDefaultsAndValidate = (schema, data, { validate = true } = {}) => {
  const result = { ...data };

  const processDef = (currentObj, fieldName, def) => {
    let val = currentObj[fieldName];

    // Array fields
    if (Array.isArray(def)) {
      const elemDef = def[0];
      if (val === undefined) {
        currentObj[fieldName] = [];
        val = currentObj[fieldName];
      }
      if (Array.isArray(val) && elemDef) {
        if (elemDef.type === 'ObjectId' || elemDef.ref) {
          currentObj[fieldName] = val.map((item) => normalizeId(item));
        } else if (isPlainObject(elemDef) && !elemDef.type) {
          // Subdocument schema
          currentObj[fieldName] = val.map((sub) => {
            const subObj = { ...sub };
            if (!subObj._id) subObj._id = generateId();
            for (const [subKey, subDef] of Object.entries(elemDef)) {
              processDef(subObj, subKey, subDef);
            }
            return subObj;
          });
        } else if (elemDef.type === String) {
          currentObj[fieldName] = val.map((item) => applyFieldModifiers(item, elemDef));
        }
      }
      return;
    }

    // Nested schema object without direct `type`
    if (isPlainObject(def) && def.type === undefined && def.default === undefined) {
      if (val === undefined || !isPlainObject(val)) {
        val = isPlainObject(val) ? val : {};
      } else {
        val = { ...val };
      }
      for (const [nestedKey, nestedDef] of Object.entries(def)) {
        processDef(val, nestedKey, nestedDef);
      }
      currentObj[fieldName] = val;
      return;
    }

    // Apply default if undefined
    if (val === undefined && def.default !== undefined) {
      val = typeof def.default === 'function' ? def.default() : Array.isArray(def.default) ? [...def.default] : isPlainObject(def.default) ? { ...def.default } : def.default;
      currentObj[fieldName] = val;
    }

    // Apply type coercion and string modifiers
    if (val !== undefined && val !== null) {
      val = applyFieldModifiers(val, def);
      currentObj[fieldName] = val;
    }

    if (!validate) return;

    // Required check
    const reqInfo = isRequiredDef(def);
    if (reqInfo.required && (val === undefined || val === null || val === '')) {
      const err = new Error(reqInfo.message || `${fieldName} is required`);
      err.name = 'ValidationError';
      throw err;
    }

    if (val === undefined || val === null || val === '') return;

    // Enum check
    if (Array.isArray(def.enum) && !def.enum.includes(val)) {
      const err = new Error(`${val} is not a valid value for ${fieldName}`);
      err.name = 'ValidationError';
      throw err;
    }

    // Regex match check
    if (def.match && typeof val === 'string') {
      const regex = Array.isArray(def.match) ? def.match[0] : def.match;
      const msg = Array.isArray(def.match) ? def.match[1] : `${fieldName} is invalid`;
      if (regex instanceof RegExp && !regex.test(val)) {
        const err = new Error(msg);
        err.name = 'ValidationError';
        throw err;
      }
    }

    // Numeric min/max check
    if (def.type === Number && typeof val === 'number') {
      if (def.min !== undefined) {
        const minVal = Array.isArray(def.min) ? def.min[0] : def.min;
        if (val < minVal) {
          const err = new Error(getBoundMessage(def.min, `${fieldName} cannot be less than ${minVal}`));
          err.name = 'ValidationError';
          throw err;
        }
      }
      if (def.max !== undefined) {
        const maxVal = Array.isArray(def.max) ? def.max[0] : def.max;
        if (val > maxVal) {
          const err = new Error(getBoundMessage(def.max, `${fieldName} cannot be greater than ${maxVal}`));
          err.name = 'ValidationError';
          throw err;
        }
      }
    }
  };

  for (const [fieldName, def] of Object.entries(schema)) {
    processDef(result, fieldName, def);
  }

  return result;
};

const getHiddenFields = (schema) => {
  const hidden = new Set();
  for (const [k, def] of Object.entries(schema)) {
    if (isPlainObject(def) && def.select === false) {
      hidden.add(k);
    }
  }
  return hidden;
};

const applyProjection = (plainObj, hiddenFields, parsedSelect) => {
  const out = { ...plainObj };

  if (!parsedSelect) {
    for (const h of hiddenFields) {
      delete out[h];
    }
    return out;
  }

  const { include, exclude, forceInclude } = parsedSelect;

  if (include.size > 0) {
    const picked = { _id: out._id };
    for (const key of include) {
      if (out[key] !== undefined) picked[key] = out[key];
    }
    for (const key of forceInclude) {
      if (out[key] !== undefined) picked[key] = out[key];
    }
    return picked;
  }

  for (const h of hiddenFields) {
    if (!forceInclude.has(h)) {
      delete out[h];
    }
  }

  for (const key of exclude) {
    delete out[key];
  }

  return out;
};

const applyUpdateOperator = (targetObj, update) => {
  const next = deserializeFromFirestore(JSON.parse(JSON.stringify(targetObj)));
  // Restore Date fields properly if JSON stringified
  const restoreDates = (src, dst) => {
    for (const [k, v] of Object.entries(src)) {
      if (v instanceof Date) dst[k] = new Date(v.getTime());
      else if (isPlainObject(v) && isPlainObject(dst[k])) restoreDates(v, dst[k]);
    }
  };
  restoreDates(targetObj, next);

  const keys = Object.keys(update || {});
  const hasOperators = keys.some((k) => k.startsWith('$'));

  if (!hasOperators) {
    for (const [k, v] of Object.entries(update || {})) {
      if (k === '_id' || v === undefined) continue;
      setByPath(next, k, v);
    }
    return next;
  }

  for (const [op, payload] of Object.entries(update)) {
    if (!isPlainObject(payload)) continue;
    switch (op) {
      case '$set':
        for (const [k, v] of Object.entries(payload)) {
          if (k === '_id' || v === undefined) continue;
          setByPath(next, k, v);
        }
        break;
      case '$unset':
        for (const k of Object.keys(payload)) {
          deleteByPath(next, k);
        }
        break;
      case '$inc':
        for (const [k, delta] of Object.entries(payload)) {
          const cur = Number(getByPath(next, k) || 0);
          setByPath(next, k, cur + Number(delta));
        }
        break;
      case '$push':
        for (const [k, v] of Object.entries(payload)) {
          const arr = Array.isArray(getByPath(next, k)) ? [...getByPath(next, k)] : [];
          if (isPlainObject(v) && Array.isArray(v.$each)) {
            arr.push(...v.$each);
          } else {
            arr.push(v);
          }
          setByPath(next, k, arr);
        }
        break;
      case '$addToSet':
        for (const [k, v] of Object.entries(payload)) {
          const arr = Array.isArray(getByPath(next, k)) ? [...getByPath(next, k)] : [];
          if (!arr.some((item) => valuesEqual(item, v))) {
            arr.push(v);
          }
          setByPath(next, k, arr);
        }
        break;
      case '$pull':
        for (const [k, v] of Object.entries(payload)) {
          const arr = Array.isArray(getByPath(next, k)) ? getByPath(next, k) : [];
          setByPath(next, k, arr.filter((item) => !valuesEqual(item, v)));
        }
        break;
      default:
        break;
    }
  }

  return next;
};

const createFirestoreModel = (modelName, baseCollectionName, schema = {}, options = {}) => {
  const collectionName = getCollectionName(baseCollectionName);
  const hiddenFields = getHiddenFields(schema);
  const methods = options.methods || {};
  const preSaveHooks = options.preSave || [];
  const indexes = options.indexes || [];
  const useTimestamps = Boolean(options.timestamps);

  const getColRef = () => collection(getDb(), collectionName);

  const getRefModelName = (fieldPath) => {
    const def = schema[fieldPath];
    if (!def) return null;
    if (Array.isArray(def) && def[0] && def[0].ref) return def[0].ref;
    if (isPlainObject(def) && def.ref) return def.ref;
    return null;
  };

  const resolvePopulateOnData = async (plainObj, populateSpecs) => {
    if (!populateSpecs.length) return plainObj;

    for (const { path: fieldPath, select } of populateSpecs) {
      const refName = getRefModelName(fieldPath);
      if (!refName) continue;
      const RefModel = modelsByName.get(refName);
      if (!RefModel) continue;

      const rawVal = plainObj[fieldPath];
      if (!rawVal) continue;

      const parsedSel = parseSelectSpec(select);

      if (Array.isArray(rawVal)) {
        const docs = await Promise.all(
          rawVal.map(async (item) => {
            const id = normalizeId(item);
            if (!id) return null;
            const fetched = await RefModel._fetchRawById(id);
            return fetched ? applyProjection(fetched, RefModel._hiddenFields, parsedSel) : null;
          })
        );
        plainObj[fieldPath] = docs.filter(Boolean);
      } else if (typeof rawVal === 'string') {
        const fetched = await RefModel._fetchRawById(rawVal);
        plainObj[fieldPath] = fetched ? applyProjection(fetched, RefModel._hiddenFields, parsedSel) : null;
      } else if (isPlainObject(rawVal) && rawVal._id) {
        plainObj[fieldPath] = applyProjection(rawVal, RefModel._hiddenFields, parsedSel);
      }
    }

    return plainObj;
  };

  const wrapDocument = (rawData, { isNew = false, selectSpec = null } = {}) => {
    const parsedSelect = parseSelectSpec(selectSpec);
    const data = isNew
      ? { _id: rawData._id || generateId(), ...rawData }
      : { ...rawData };

    const visibleKeys = new Set(Object.keys(data));
    if (!isNew) {
      if (!parsedSelect) {
        for (const h of hiddenFields) visibleKeys.delete(h);
      } else if (parsedSelect.include.size > 0) {
        for (const k of Array.from(visibleKeys)) {
          if (k !== '_id' && !parsedSelect.include.has(k) && !parsedSelect.forceInclude.has(k)) {
            visibleKeys.delete(k);
          }
        }
      } else {
        for (const h of hiddenFields) {
          if (!parsedSelect.forceInclude.has(h)) visibleKeys.delete(h);
        }
        for (const e of parsedSelect.exclude) visibleKeys.delete(e);
      }
    }

    const docObj = {
      _id: data._id
    };

    Object.defineProperty(docObj, 'id', {
      get() {
        return docObj._id;
      },
      enumerable: false
    });

    Object.defineProperty(docObj, '__isNew', {
      value: isNew,
      writable: true,
      enumerable: false
    });

    Object.defineProperty(docObj, '__hiddenExcluded', {
      value: new Set(
        Array.from(hiddenFields).filter((h) => !visibleKeys.has(h))
      ),
      writable: true,
      enumerable: false
    });

    // Populate enumerable data properties
    for (const [k, v] of Object.entries(data)) {
      if (k === '_id') continue;
      if (isNew || visibleKeys.has(k)) {
        docObj[k] = v;
      }
    }

    // Attach schema methods
    for (const [methodName, fn] of Object.entries(methods)) {
      Object.defineProperty(docObj, methodName, {
        value: fn.bind(docObj),
        enumerable: false,
        writable: true
      });
    }

    const getSerializedData = () => {
      const merged = { ...docObj };
      // Preserve excluded hidden fields if they existed before update
      for (const h of docObj.__hiddenExcluded) {
        if (merged[h] === undefined && data[h] !== undefined) {
          merged[h] = data[h];
        }
      }
      // Collapse any populated ref objects back to their string IDs before saving
      for (const [k] of Object.entries(schema)) {
        const refName = getRefModelName(k);
        if (!refName) continue;
        if (Array.isArray(merged[k])) {
          merged[k] = merged[k].map((item) => normalizeId(item));
        } else if (merged[k] && typeof merged[k] === 'object' && merged[k]._id) {
          merged[k] = normalizeId(merged[k]);
        }
      }
      return merged;
    };

    Object.defineProperty(docObj, 'populate', {
      enumerable: false,
      value: async function (fieldPath, select) {
        const temp = { ...docObj };
        await resolvePopulateOnData(temp, [{ path: fieldPath, select }]);
        docObj[fieldPath] = temp[fieldPath];
        return docObj;
      }
    });

    Object.defineProperty(docObj, 'toObject', {
      enumerable: false,
      value: function () {
        const out = { _id: docObj._id };
        for (const [k, v] of Object.entries(docObj)) {
          if (k === '_id') continue;
          if (typeof v === 'function') continue;
          out[k] = v;
        }
        return out;
      }
    });

    Object.defineProperty(docObj, 'toJSON', {
      enumerable: false,
      value: function () {
        const out = docObj.toObject();
        out.id = docObj._id;
        return out;
      }
    });

    Object.defineProperty(docObj, 'save', {
      enumerable: false,
      value: async function (saveOpts = {}) {
        const shouldValidate = saveOpts.validateBeforeSave !== false;
        const candidate = getSerializedData();

        if (!candidate._id) {
          candidate._id = generateId();
          docObj._id = candidate._id;
        }

        if (useTimestamps) {
          if (!candidate.createdAt) candidate.createdAt = new Date();
          candidate.updatedAt = new Date();
        }

        const prepared = applyDefaultsAndValidate(schema, candidate, { validate: shouldValidate });
        prepared._id = candidate._id;

        // Enforce unique field and compound indexes
        await Model._checkUniqueConstraints(prepared, prepared._id);

        // Temporarily copy prepared values onto docObj for pre-save hooks
        for (const [k, v] of Object.entries(prepared)) {
          if (k !== '_id') docObj[k] = v;
        }

        for (const hook of preSaveHooks) {
          await new Promise((resolve, reject) => {
            let called = false;
            const next = (err) => {
              if (called) return;
              called = true;
              if (err) reject(err);
              else resolve();
            };
            const maybePromise = hook.call(docObj, next);
            if (maybePromise && typeof maybePromise.then === 'function') {
              maybePromise.then(() => next(), reject);
            } else if (hook.length === 0) {
              next();
            }
          });
        }

        // Re-read in case pre-save hook mutated any fields
        const finalObj = applyDefaultsAndValidate(schema, getSerializedData(), { validate: false });
        finalObj._id = docObj._id;

        const firestorePayload = serializeForFirestore(finalObj);
        await setDoc(doc(getColRef(), finalObj._id), firestorePayload);

        docObj.__isNew = false;
        for (const [k, v] of Object.entries(finalObj)) {
          if (k === '_id') continue;
          if (!docObj.__hiddenExcluded.has(k)) {
            docObj[k] = v;
          }
          data[k] = v;
        }

        return docObj;
      }
    });

    Object.defineProperty(docObj, 'deleteOne', {
      enumerable: false,
      value: async function () {
        await deleteDoc(doc(getColRef(), docObj._id));
        return { acknowledged: true, deletedCount: 1 };
      }
    });

    return docObj;
  };

  class FirestoreQuery {
    constructor(mode, filterOrId = {}) {
      this._mode = mode; // 'find' | 'findOne' | 'findById'
      this._filterOrId = filterOrId;
      this._populates = [];
      this._selectSpec = null;
      this._sortSpec = null;
      this._skipCount = 0;
      this._limitCount = null;
      this._isLean = false;
    }

    populate(pathOrObj, select) {
      if (typeof pathOrObj === 'string') {
        this._populates.push({ path: pathOrObj, select });
      } else if (isPlainObject(pathOrObj) && pathOrObj.path) {
        this._populates.push({ path: pathOrObj.path, select: pathOrObj.select });
      }
      return this;
    }

    select(spec) {
      this._selectSpec = spec;
      return this;
    }

    sort(spec) {
      this._sortSpec = spec;
      return this;
    }

    skip(n) {
      this._skipCount = Math.max(0, Number(n) || 0);
      return this;
    }

    limit(n) {
      this._limitCount = Number(n);
      return this;
    }

    lean() {
      this._isLean = true;
      return this;
    }

    async exec() {
      if (this._mode === 'findById') {
        const raw = await Model._fetchRawById(normalizeId(this._filterOrId));
        if (!raw) return null;
        return this._finalizeSingle(raw);
      }

      const allRaw = await Model._fetchAllRaw();
      let filtered = allRaw.filter((item) => matchesFilter(item, this._filterOrId));

      if (this._sortSpec) {
        filtered = applySort(filtered, parseSortSpec(this._sortSpec));
      }

      if (this._mode === 'findOne') {
        const first = filtered[0];
        if (!first) return null;
        return this._finalizeSingle(first);
      }

      if (this._skipCount > 0) {
        filtered = filtered.slice(this._skipCount);
      }
      if (this._limitCount !== null && this._limitCount > 0) {
        filtered = filtered.slice(0, this._limitCount);
      }

      const results = [];
      for (const raw of filtered) {
        results.push(await this._finalizeSingle(raw));
      }
      return results;
    }

    async _finalizeSingle(raw) {
      if (this._isLean) {
        const parsedSel = parseSelectSpec(this._selectSpec);
        const projected = applyProjection(raw, hiddenFields, parsedSel);
        await resolvePopulateOnData(projected, this._populates);
        return projected;
      }

      const docInstance = wrapDocument(raw, { isNew: false, selectSpec: this._selectSpec });
      if (this._populates.length > 0) {
        const temp = { ...docInstance };
        await resolvePopulateOnData(temp, this._populates);
        for (const { path: fieldPath } of this._populates) {
          if (temp[fieldPath] !== undefined) {
            docInstance[fieldPath] = temp[fieldPath];
          }
        }
      }
      return docInstance;
    }

    then(onFulfilled, onRejected) {
      return this.exec().then(onFulfilled, onRejected);
    }

    catch(onRejected) {
      return this.exec().catch(onRejected);
    }
  }

  function Model(data = {}) {
    return wrapDocument(data, { isNew: true });
  }

  Model.modelName = modelName;
  Model.collectionName = collectionName;
  Model._hiddenFields = hiddenFields;
  Model._schema = schema;

  Model._fetchRawById = async (id) => {
    if (!id) return null;
    const snap = await getDoc(doc(getColRef(), String(id)));
    if (!snap.exists()) return null;
    const data = deserializeFromFirestore(snap.data());
    return { ...data, _id: data._id || snap.id };
  };

  Model._fetchAllRaw = async () => {
    const snap = await getDocs(getColRef());
    return snap.docs.map((d) => {
      const data = deserializeFromFirestore(d.data());
      return { ...data, _id: data._id || d.id };
    });
  };

  Model._checkUniqueConstraints = async (candidate, excludeId) => {
    const uniqueFields = Object.entries(schema)
      .filter(([, def]) => isPlainObject(def) && def.unique)
      .map(([k]) => k);

    const uniqueIndexes = indexes.filter((idx) => idx.options && idx.options.unique);

    if (uniqueFields.length === 0 && uniqueIndexes.length === 0) return;

    const existingAll = await Model._fetchAllRaw();
    for (const row of existingAll) {
      if (excludeId && row._id === excludeId) continue;

      for (const field of uniqueFields) {
        const val = candidate[field];
        if (val === undefined || val === null || val === '') continue;
        if (valuesEqual(row[field], val)) {
          const err = new Error(`Duplicate value for unique field '${field}': ${val}`);
          err.code = 11000;
          err.keyValue = { [field]: val };
          throw err;
        }
      }

      for (const idx of uniqueIndexes) {
        const fields = Object.keys(idx.fields);
        const allMatch = fields.every((f) => valuesEqual(row[f], candidate[f]));
        if (allMatch) {
          const err = new Error(`Duplicate value for unique index (${fields.join(', ')})`);
          err.code = 11000;
          throw err;
        }
      }
    }
  };

  Model.find = (filter = {}) => new FirestoreQuery('find', filter);
  Model.findOne = (filter = {}) => new FirestoreQuery('findOne', filter);
  Model.findById = (id) => new FirestoreQuery('findById', id);

  Model.create = async (input) => {
    if (Array.isArray(input)) {
      const created = [];
      for (const item of input) {
        const docInstance = wrapDocument(item, { isNew: true });
        await docInstance.save();
        created.push(docInstance);
      }
      return created;
    }
    const docInstance = wrapDocument(input, { isNew: true });
    await docInstance.save();
    return docInstance;
  };

  Model.insertMany = async (docs) => Model.create(docs);

  Model.countDocuments = async (filter = {}) => {
    const allRaw = await Model._fetchAllRaw();
    return allRaw.filter((item) => matchesFilter(item, filter)).length;
  };

  const wrapSingleMutation = (executor) => {
    const populates = [];
    let promise = null;
    const run = () => {
      if (!promise) {
        promise = executor().then(async (docInstance) => {
          if (!docInstance || !populates.length) return docInstance;
          const temp = { ...docInstance };
          await resolvePopulateOnData(temp, populates);
          for (const { path: fieldPath } of populates) {
            if (temp[fieldPath] !== undefined) {
              docInstance[fieldPath] = temp[fieldPath];
            }
          }
          return docInstance;
        });
      }
      return promise;
    };
    return {
      populate(pathOrObj, select) {
        if (typeof pathOrObj === 'string') {
          populates.push({ path: pathOrObj, select });
        } else if (isPlainObject(pathOrObj) && pathOrObj.path) {
          populates.push({ path: pathOrObj.path, select: pathOrObj.select });
        }
        return this;
      },
      then(onFulfilled, onRejected) {
        return run().then(onFulfilled, onRejected);
      },
      catch(onRejected) {
        return run().catch(onRejected);
      }
    };
  };

  Model.findByIdAndUpdate = (id, update = {}, opts = {}) =>
    wrapSingleMutation(async () => {
      const targetId = normalizeId(id);
      const existing = await Model._fetchRawById(targetId);

      if (!existing) {
        if (opts.upsert) {
          const base = applyUpdateOperator({ _id: targetId }, update);
          const docInstance = wrapDocument(base, { isNew: true });
          await docInstance.save({ validateBeforeSave: Boolean(opts.runValidators) });
          return docInstance;
        }
        return null;
      }

      const updatedRaw = applyUpdateOperator(existing, update);
      updatedRaw._id = existing._id;
      if (useTimestamps) updatedRaw.updatedAt = new Date();

      const prepared = applyDefaultsAndValidate(schema, updatedRaw, {
        validate: Boolean(opts.runValidators)
      });
      prepared._id = existing._id;

      await Model._checkUniqueConstraints(prepared, existing._id);
      await setDoc(doc(getColRef(), existing._id), serializeForFirestore(prepared));

      return wrapDocument(opts.new ? prepared : existing, { isNew: false });
    });

  Model.findOneAndUpdate = (filter = {}, update = {}, opts = {}) =>
    wrapSingleMutation(async () => {
      const allRaw = await Model._fetchAllRaw();
      const existing = allRaw.find((item) => matchesFilter(item, filter));

      if (!existing) {
        if (opts.upsert) {
          const seed = {};
          for (const [k, v] of Object.entries(filter)) {
            if (!k.startsWith('$') && !isPlainObject(v)) {
              seed[k] = v;
            }
          }
          const base = applyUpdateOperator(seed, update);
          base._id = base._id || generateId();
          const docInstance = wrapDocument(base, { isNew: true });
          await docInstance.save({ validateBeforeSave: Boolean(opts.runValidators) });
          return docInstance;
        }
        return null;
      }

      return Model.findByIdAndUpdate(existing._id, update, opts);
    });

  Model.updateOne = async (filter = {}, update = {}, opts = {}) => {
    const allRaw = await Model._fetchAllRaw();
    const existing = allRaw.find((item) => matchesFilter(item, filter));

    if (!existing) {
      if (opts.upsert) {
        await Model.findOneAndUpdate(filter, update, { upsert: true, new: true });
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      }
      return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
    }

    await Model.findByIdAndUpdate(existing._id, update, { new: true });
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  };

  Model.updateMany = async (filter = {}, update = {}) => {
    const allRaw = await Model._fetchAllRaw();
    const matches = allRaw.filter((item) => matchesFilter(item, filter));
    for (const row of matches) {
      const updatedRaw = applyUpdateOperator(row, update);
      updatedRaw._id = row._id;
      if (useTimestamps) updatedRaw.updatedAt = new Date();
      await setDoc(doc(getColRef(), row._id), serializeForFirestore(updatedRaw));
    }
    return { acknowledged: true, matchedCount: matches.length, modifiedCount: matches.length };
  };

  Model.findByIdAndDelete = async (id) => {
    const targetId = normalizeId(id);
    const existing = await Model._fetchRawById(targetId);
    if (!existing) return null;
    await deleteDoc(doc(getColRef(), existing._id));
    return wrapDocument(existing, { isNew: false });
  };

  Model.findOneAndDelete = async (filter = {}) => {
    const allRaw = await Model._fetchAllRaw();
    const existing = allRaw.find((item) => matchesFilter(item, filter));
    if (!existing) return null;
    await deleteDoc(doc(getColRef(), existing._id));
    return wrapDocument(existing, { isNew: false });
  };

  Model.deleteOne = async (filter = {}) => {
    const res = await Model.findOneAndDelete(filter);
    return { acknowledged: true, deletedCount: res ? 1 : 0 };
  };

  Model.deleteMany = async (filter = {}) => {
    const allRaw = await Model._fetchAllRaw();
    const matches = allRaw.filter((item) => matchesFilter(item, filter));
    for (const row of matches) {
      await deleteDoc(doc(getColRef(), row._id));
    }
    return { acknowledged: true, deletedCount: matches.length };
  };

  Model.bulkWrite = async (operations = []) => {
    let matchedCount = 0;
    let modifiedCount = 0;
    let upsertedCount = 0;
    let insertedCount = 0;
    let deletedCount = 0;

    for (const op of operations) {
      if (op.updateOne) {
        const res = await Model.updateOne(op.updateOne.filter, op.updateOne.update, {
          upsert: Boolean(op.updateOne.upsert)
        });
        matchedCount += res.matchedCount || 0;
        modifiedCount += res.modifiedCount || 0;
        upsertedCount += res.upsertedCount || 0;
      } else if (op.updateMany) {
        const res = await Model.updateMany(op.updateMany.filter, op.updateMany.update);
        matchedCount += res.matchedCount || 0;
        modifiedCount += res.modifiedCount || 0;
      } else if (op.insertOne) {
        await Model.create(op.insertOne.document);
        insertedCount += 1;
      } else if (op.deleteOne) {
        const res = await Model.deleteOne(op.deleteOne.filter);
        deletedCount += res.deletedCount || 0;
      } else if (op.deleteMany) {
        const res = await Model.deleteMany(op.deleteMany.filter);
        deletedCount += res.deletedCount || 0;
      }
    }

    return {
      acknowledged: true,
      matchedCount,
      modifiedCount,
      upsertedCount,
      insertedCount,
      deletedCount
    };
  };

  // Register model for populate() lookups
  modelsByName.set(modelName, Model);
  return Model;
};

module.exports = {
  createFirestoreModel,
  generateId,
  normalizeId
};
