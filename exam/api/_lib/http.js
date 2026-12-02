// Body parsing and JSON replies. No game knowledge.

export const MAX_BODY_BYTES = 8192;

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && !Buffer.isBuffer(v);
}

function parseText(text) {
  let v;
  try {
    v = JSON.parse(text);
  } catch {
    throw { code: 'bad_json' };
  }
  if (!isPlainObject(v)) throw { code: 'bad_json' };
  return v;
}

export function readJson(req) {
  const pre = req.body;
  if (pre !== undefined && pre !== null) {
    if (isPlainObject(pre)) return Promise.resolve(pre);
    if (typeof pre === 'string' || Buffer.isBuffer(pre)) {
      const buf = Buffer.from(pre);
      if (buf.length > MAX_BODY_BYTES) return Promise.reject({ code: 'too_big' });
      try {
        return Promise.resolve(parseText(buf.toString('utf8')));
      } catch (e) {
        return Promise.reject(e);
      }
    }
    return Promise.reject({ code: 'bad_json' });
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let done = false;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('error', onError);
      fn(v);
    };
    const onData = (c) => {
      const b = Buffer.from(c);
      size += b.length;
      if (size > MAX_BODY_BYTES) {
        if (typeof req.pause === 'function') req.pause();
        finish(reject, { code: 'too_big' });
        return;
      }
      chunks.push(b);
    };
    const onEnd = () => {
      try {
        finish(resolve, parseText(Buffer.concat(chunks).toString('utf8')));
      } catch (e) {
        finish(reject, e);
      }
    };
    const onError = () => finish(reject, { code: 'bad_json' });
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
}

export function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}
