const cs = String.raw;

/* ---------- Đọc Dockerfile ---------- */

// Tách Dockerfile thành các stage. Mỗi lệnh là { op, args, flags, words }.
function docker(src) {
  const lines = [];
  let buffer = "", heredoc = null;
  for (const raw of src.split("\n")) {
    if (heredoc) { buffer += "\n" + raw; if (raw.trim() === heredoc) { lines.push(buffer); buffer = ""; heredoc = null; } continue; }
    if (/^\s*#/.test(raw) || (!raw.trim() && !buffer)) continue;
    if (/\\\s*$/.test(raw)) { buffer += raw.replace(/\\\s*$/, " "); continue; }
    buffer += raw;
    const doc = buffer.match(/<<-?["']?(\w+)["']?/);
    if (doc && /^\s*(RUN|COPY)\b/i.test(buffer)) { heredoc = doc[1]; continue; }
    lines.push(buffer); buffer = "";
  }
  if (buffer) lines.push(buffer);
  const args = {}, stages = [];
  const expand = (t) => t.replace(/\$\{(\w+)(?::-([^}]*))?\}|\$(\w+)/g, (all, a, d, b) => args[a ?? b] ?? d ?? all);
  for (const line of lines) {
    const [, op, rest] = line.trim().match(/^(\w+)\s*([\s\S]*)$/) ?? [, line.trim(), ""];
    const OP = op.toUpperCase();
    if (OP === "ARG") { const [k, v] = rest.split("="); if (v !== undefined) args[k.trim()] ??= v.trim().replace(/^["']|["']$/g, ""); }
    if (OP === "FROM") {
      const [, image, name] = expand(rest).replace(/--platform=\S+\s*/, "").trim().match(/^(\S+)(?:\s+as\s+(\S+))?/i) ?? [];
      stages.push({ image: (image ?? "").toLowerCase(), name: (name ?? "").toLowerCase(), list: [] });
      continue;
    }
    const flags = [...rest.matchAll(/(?:^|\s)--([\w-]+)(?:=(\S+))?/g)].reduce((o, m) => ({ ...o, [m[1]]: m[2] ?? true }), {});
    const plain = rest.replace(/(^|\s)--[\w-]+(=\S+)?/g, " ").trim();
    const words = plain.startsWith("[") ? json(plain) ?? [] : plain.split(/\s+/);
    stages.at(-1)?.list.push({ op: OP, args: rest.trim(), flags, words, exec: plain.startsWith("[") && Boolean(json(plain)) });
  }
  // Stage FROM một stage khác thì kế thừa image gốc của nó
  const base = (s, depth = 0) => { const p = stages.find((x) => x.name && x.name === s.image && x !== s); return p && depth < 9 ? base(p, depth + 1) : s.image; };
  for (const s of stages) s.base = base(s);
  return stages;
}
function json(t) { try { const v = JSON.parse(t); return Array.isArray(v) ? v.map(String) : null; } catch { return null; } }

const parentOf = (stages, s) => stages.find((x) => x.name && x.name === s.image && x !== s);
// Mọi lệnh có hiệu lực trong stage, gồm cả stage cha
const chain = (stages, s) => { const p = parentOf(stages, s); return [...(p ? chain(stages, p) : []), ...s.list]; };
const isSdk = (s) => /dotnet\/sdk/.test(s.base);
const runs = (i, re) => i.op === "RUN" && re.test(i.args);
const copiesContext = (i) => (i.op === "COPY" || i.op === "ADD") && !i.flags.from;
const sources = (i) => i.words.slice(0, -1).map((w) => w.replace(/^\.\//, ""));
// COPY cả thư mục chứa code, không phải từng file khai báo
const copiesCode = (i) => copiesContext(i) && sources(i).some((w) => w === "" || w === "." || (!/\.(\w+|\*)$/.test(w) && !/csproj|props|targets|sln|config|json|lock/.test(w)));
const join = (dir, p) => { const out = []; for (const x of (p.startsWith("/") ? p : `${dir}/${p}`).split("/")) if (x === "..") out.pop(); else if (x && x !== ".") out.push(x); return "/" + out.join("/"); };

const twoStages = (src) => {
  const st = docker(src);
  if (!st.length) return "Chưa có lệnh FROM nào.";
  if (st.length < 2) return "Mới có một stage. SDK và source đang nằm lại trong image chạy thật.";
  if (isSdk(st.at(-1))) return "Stage cuối vẫn dựa trên image sdk.";
  if (!st.some(isSdk)) return "Không thấy stage nào dùng image dotnet/sdk để build.";
  if (!/dotnet\/(aspnet|runtime-deps)/.test(st.at(-1).base)) return `Stage cuối đang là ${st.at(-1).base || "trống"}. App web cần image dotnet/aspnet.`;
  return true;
};
const pinned = (src) => {
  for (const s of docker(src)) {
    if (!/\/dotnet\//.test(s.base)) continue;
    const tag = s.base.split("@")[0].split(":")[1];
    if (!tag || tag === "latest") return `${s.base} không ghi phiên bản, mỗi lần build có thể ra một bản .NET khác.`;
    if (!/^10\.0/.test(tag)) return `${s.base} không phải .NET 10.`;
  }
  return true;
};
const restoreCached = (projects, extras = []) => (src) => {
  const st = docker(src);
  const stage = st.find((s) => s.list.some((i) => runs(i, /dotnet\s+restore/)));
  if (!stage) return "Không thấy lệnh dotnet restore riêng, nên restore đang chạy lại cùng publish mỗi lần sửa code.";
  const all = chain(st, stage), at = all.findIndex((i) => runs(i, /dotnet\s+restore/)), before = all.slice(0, at);
  if (before.some(copiesCode)) return "Cả thư mục source đã được COPY trước restore. Sửa một dòng code là layer restore mất cache.";
  const copied = before.filter(copiesContext);
  const parents = copied.some((i) => i.flags.parents && i.args.includes(".csproj"));
  for (const p of projects) {
    if (parents) break;
    const name = p.split("/").at(-1);
    const hit = copied.find((i) => i.args.includes(name));
    if (!hit) return copied.some((i) => /\*[\w.*]*csproj/.test(i.args)) ? "COPY với dấu * gom mọi file csproj vào chung một thư mục và làm mất cấu trúc src/…/. Chép từng file, hoặc dùng COPY --parents." : `Chưa COPY ${name} trước khi restore.`;
    const dest = hit.words.at(-1), folder = p.split("/").at(-2);
    if (!dest.includes(folder) && !dest.includes(name)) return `${name} phải nằm đúng thư mục ${folder}/, nếu không ProjectReference sẽ trỏ sai.`;
  }
  for (const x of extras) if (!copied.some((i) => i.args.includes(x) || (x.endsWith(".props") && /\*\.props/.test(i.args)))) return `Chưa COPY ${x} trước khi restore. Restore cần nó để biết phiên bản gói.`;
  return true;
};
const publishAfterCode = (src) => {
  const st = docker(src), stage = st.find((s) => chain(st, s).some((i) => runs(i, /dotnet\s+publish/)));
  if (!stage) return "Không thấy lệnh dotnet publish.";
  const all = chain(st, stage), pub = all.findIndex((i) => runs(i, /dotnet\s+publish/)), code = all.findIndex(copiesCode);
  if (code < 0) return "Không thấy lệnh COPY đưa source vào stage build.";
  if (code > pub) return "Source được COPY sau khi publish.";
  if (/(-c|--configuration)[\s=]+Debug/i.test(all[pub].args)) return "Đang publish bản Debug.";
  return true;
};
const takesOutput = (src) => {
  const st = docker(src), last = st.at(-1);
  if (!last || st.length < 2) return "Chưa có stage chạy riêng.";
  const own = chain(st, last);
  if (own.some(copiesCode)) return "Stage cuối đang COPY source từ máy build vào image.";
  const copy = own.find((i) => i.op === "COPY" && i.flags.from && i.flags.from !== true);
  if (!copy) return "Stage cuối chưa có COPY --from=<stage build>.";
  const from = String(copy.flags.from).toLowerCase();
  const target = st.find((s, i) => s.name === from || String(i) === from);
  if (!target) return `Không có stage nào tên "${copy.flags.from}".`;
  const all = chain(st, target);
  let dir = "/", out = null;
  for (const i of all) {
    if (i.op === "WORKDIR") dir = join(dir, i.words[0] ?? "/");
    const o = runs(i, /dotnet\s+publish/) && (i.args.match(/(?:-o|--output)[\s=]+["']?([^\s"']+)/)?.[1] ?? null);
    if (o) out = join(dir, o);
  }
  const taken = join("/", copy.words[0] ?? "");
  if (out && taken !== out && !out.startsWith(taken + "/")) return `publish ghi ra ${out} nhưng COPY --from lại lấy ${taken}.`;
  return true;
};
const nonRoot = (src) => {
  const st = docker(src), last = st.at(-1);
  if (!last) return "Chưa có stage nào.";
  const user = chain(st, last).filter((i) => i.op === "USER").at(-1)?.words[0]?.split(":")[0];
  if (!user) return /chiseled|distroless/.test(last.base) ? true : "Chưa có lệnh USER. Image .NET có sẵn user app, nhưng mặc định vẫn chạy bằng root.";
  if (/^(root|0)$/.test(user)) return "USER cuối cùng vẫn là root.";
  if (/^\$\{?APP_UID\}?$|^\d+$/.test(user)) return true;
  return `USER ${user} là tên, không phải số. Kubernetes với runAsNonRoot sẽ từ chối chạy.`;
};
const vietnamese = (src) => {
  const st = docker(src), last = st.at(-1);
  if (!last) return "Chưa có stage nào.";
  const all = chain(st, last), slim = /alpine|chiseled|distroless/.test(last.base) && !/extra/.test(last.base);
  if (all.some((i) => i.op === "ENV" && /DOTNET_SYSTEM_GLOBALIZATION_INVARIANT[\s=]+["']?(1|true)/i.test(i.args))) return "DOTNET_SYSTEM_GLOBALIZATION_INVARIANT đang bật, nên vi-VN không dùng được.";
  if (!slim) return true;
  if (/alpine/.test(last.base) && all.some((i) => runs(i, /icu/)) && all.some((i) => runs(i, /tzdata/)) && all.some((i) => i.op === "ENV" && /GLOBALIZATION_INVARIANT[\s=]+["']?(0|false)/i.test(i.args))) return true;
  return `${last.base} không có ICU và tzdata, nên vi-VN và múi giờ Asia/Ho_Chi_Minh đều lỗi. Dùng bản -extra hoặc image mặc định.`;
};
const execEntry = (dll) => (src) => {
  const st = docker(src), last = st.at(-1);
  const e = last && chain(st, last).filter((i) => i.op === "ENTRYPOINT" || i.op === "CMD").at(-1);
  if (!e) return "Chưa có ENTRYPOINT.";
  if (!e.exec) return "Đang dùng dạng shell. /bin/sh trở thành PID 1 và thường không chuyển SIGTERM cho app. Viết dạng mảng JSON với dấu nháy kép.";
  if (/^(sh|bash|\/bin\/)/.test(e.words[0] ?? "")) return "ENTRYPOINT đang gọi qua shell.";
  return e.words.some((w) => w.includes(dll.replace(".dll", ""))) ? true : `ENTRYPOINT phải chạy ${dll}.`;
};

/* ---------- .dockerignore ---------- */

const ignored = (src, path) => {
  let out = false;
  for (const raw of src.split("\n")) {
    let p = raw.trim();
    if (!p || p.startsWith("#")) continue;
    const not = p.startsWith("!");
    p = p.replace(/^!/, "").trim().replace(/^\.?\//, "").replace(/\/+$/, "");
    const re = p.split("/").map((x) => (x === "**" ? "\u0001" : x.replace(/[.+^$(){}|\\]/g, "\\$&").replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]"))).join("/")
      .replace(/^\u0001\//, "(?:.*/)?").replace(/\/\u0001\//g, "/(?:.*/)?").replace(/\/\u0001$/, "/.*").replace(/^\u0001$/, ".*");
    // Loại một thư mục là loại mọi thứ bên trong
    if (new RegExp(`^${re}(?:/.*)?$`).test(path)) out = !not;
  }
  return out;
};
const ignoreRule = (drop, keep) => (src) => {
  const left = drop.filter((p) => !ignored(src, p)), lost = keep.filter((p) => ignored(src, p));
  if (left.length) return `Vẫn lọt vào build context: ${left.join(", ")}`;
  if (lost.length) return `Loại nhầm file cần cho build: ${lost.join(", ")}`;
  return true;
};

/* ---------- Đọc YAML (tập con mà manifest Kubernetes dùng) ---------- */

function yaml(src) {
  return src.split(/^---.*$/m).map(yamlDoc).filter((d) => d && typeof d === "object");
}
function yamlDoc(src) {
  const rows = [];
  for (const raw of src.split("\n")) {
    if (/^\s*\t/.test(raw)) throw new Error("YAML không cho thụt lề bằng tab.");
    const text = stripComment(raw);
    if (text.trim()) rows.push({ at: text.search(/\S/), t: text.trim(), raw });
  }
  let i = 0;
  const block = (at) => (rows[i].t === "-" || rows[i].t.startsWith("- ") ? seq(at) : map(at));
  const seq = (at) => {
    const out = [];
    while (i < rows.length && rows[i].at === at && (rows[i].t === "-" || rows[i].t.startsWith("- "))) {
      const rest = rows[i].t.slice(1).trim();
      if (!rest) { i++; out.push(i < rows.length && rows[i].at > at ? block(rows[i].at) : null); continue; }
      const inner = at + rows[i].t.length - rest.length;
      if (keyOf(rest)) { rows[i] = { ...rows[i], at: inner, t: rest }; out.push(map(inner)); } else { out.push(scalar(rest)); i++; }
    }
    return out;
  };
  const map = (at) => {
    const out = {};
    while (i < rows.length && rows[i].at === at) {
      const kv = keyOf(rows[i].t);
      if (!kv) throw new Error(`Không đọc được dòng: ${rows[i].t}`);
      const [key, value] = kv;
      if (key in out) throw new Error(`Khóa "${key}" bị khai báo hai lần trong cùng một mục.`);
      i++;
      if (/^[|>][+-]?$/.test(value)) { const body = []; while (i < rows.length && rows[i].at > at) body.push(rows[i++].raw.trim()); out[key] = body.join("\n"); continue; }
      if (value !== "") { out[key] = scalar(value); continue; }
      const next = rows[i];
      out[key] = next && (next.at > at || (next.at === at && (next.t === "-" || next.t.startsWith("- ")))) ? block(next.at) : null;
    }
    if (i < rows.length && rows[i].at > at) throw new Error(`Thụt lề lạ ở dòng: ${rows[i].t}`);
    return out;
  };
  if (!rows.length) return null;
  const doc = block(rows[0].at);
  if (i < rows.length) throw new Error(`Thụt lề lạ ở dòng: ${rows[i].t}`);
  return doc;
}
function stripComment(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c;
    else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}
function keyOf(t) {
  const m = t.match(/^("[^"]*"|'[^']*'|[^\s{["'][^:]*?)\s*:(?:\s+([\s\S]*))?$/);
  return m ? [m[1].replace(/^["']|["']$/g, ""), (m[2] ?? "").trim()] : null;
}
function scalar(t) {
  if (/^[[{]/.test(t)) return flow(t);
  if (/^".*"$|^'.*'$/.test(t)) return t.slice(1, -1);
  if (/^(null|~)$/i.test(t)) return null;
  if (/^(true|false)$/i.test(t)) return /^t/i.test(t);
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t;
}
function flow(t) {
  let i = 0;
  const ws = () => { while (/\s/.test(t[i] ?? "")) i++; };
  const value = () => {
    ws();
    if (t[i] === "[") { i++; const out = []; for (ws(); t[i] !== "]"; ws()) { if (i >= t.length) throw new Error(`Thiếu dấu ] trong: ${t}`); out.push(value()); ws(); if (t[i] === ",") i++; } i++; return out; }
    if (t[i] === "{") { i++; const out = {}; for (ws(); t[i] !== "}"; ws()) { if (i >= t.length) throw new Error(`Thiếu dấu } trong: ${t}`); const k = String(token(/[:}]/)); ws(); if (t[i] === ":") i++; out[k] = value(); ws(); if (t[i] === ",") i++; } i++; return out; }
    return token(/[,\]}]/);
  };
  const token = (end) => {
    ws();
    if (t[i] === '"' || t[i] === "'") { const q = t[i++], s = i; while (i < t.length && t[i] !== q) i++; return t.slice(s, i++); }
    const s = i; while (i < t.length && !end.test(t[i])) i++;
    return scalar(t.slice(s, i).trim());
  };
  return value();
}

/** Bọc rule để lỗi cú pháp YAML hiện thành lời nhắn. */
const k8s = (check) => (src) => {
  let docs;
  try { docs = yaml(src); } catch (e) { return `YAML chưa đọc được. ${e.message}`; }
  const kind = (k) => docs.filter((d) => d.kind === k);
  const dep = kind("Deployment")[0];
  if (!dep) return "Không tìm thấy Deployment.";
  const pod = dep.spec?.template?.spec, c = pod?.containers?.[0];
  if (!c) return "Deployment chưa có spec.template.spec.containers.";
  const env = Object.fromEntries((c.env ?? []).filter(Boolean).map((e) => [e.name, String(e.value ?? "")]));
  const urls = env.ASPNETCORE_URLS?.match(/:(\d+)/)?.[1];
  const port = Number(urls ?? env.ASPNETCORE_HTTP_PORTS ?? 8080);
  const resolve = (p) => (typeof p === "string" && !/^\d+$/.test(p) ? (c.ports ?? []).find((x) => x.name === p)?.containerPort ?? `tên "${p}" chưa khai báo` : Number(p));
  return check({ docs, kind, dep, pod, c, env, port, resolve, svc: kind("Service")[0] });
};
const PROBES = { readinessProbe: "readiness", livenessProbe: "liveness" };
const seconds = (v) => (v === undefined || v === null ? undefined : Number(v));

const portRule = k8s(({ c, port, resolve, svc }) => {
  if (port < 1024) return `App được đặt nghe cổng ${port}. User không phải root không bind được cổng dưới 1024.`;
  for (const p of c.ports ?? []) if (p.containerPort !== port) return `containerPort là ${p.containerPort}, còn app nghe ở ${port}.`;
  for (const [k, name] of Object.entries(PROBES)) {
    const got = c[k]?.httpGet?.port;
    if (got === undefined) return `Thiếu ${k} dạng httpGet.`;
    if (resolve(got) !== port) return `${name} probe đang gọi cổng ${resolve(got)}, còn app nghe ở ${port}.`;
  }
  const s = svc?.spec?.ports?.[0];
  if (!s) return "Service chưa khai báo ports.";
  if (Number(s.port) !== 80) return `Các service khác vẫn gọi qua cổng 80, nhưng Service đang mở cổng ${s.port}.`;
  const target = s.targetPort ?? s.port;
  return resolve(target) === port ? true : `Service chuyển traffic vào cổng ${resolve(target)}, còn app nghe ở ${port}.`;
});
const probePaths = (live, ready) => k8s(({ c }) => {
  const l = c.livenessProbe?.httpGet?.path, r = c.readinessProbe?.httpGet?.path;
  if (r !== ready) return `readinessProbe phải gọi ${ready}, đang là ${r ?? "trống"}.`;
  if (l !== live) return `livenessProbe phải gọi ${live}, đang là ${l ?? "trống"}. Liveness dính tới database là database chậm thì mọi pod bị khởi động lại.`;
  return true;
});
const secured = k8s(({ pod, c }) => {
  const get = (k) => c.securityContext?.[k] ?? pod.securityContext?.[k];
  if (get("runAsNonRoot") !== true) return "Thiếu runAsNonRoot: true.";
  if (get("runAsUser") === 0) return "runAsUser: 0 chính là root, pod sẽ bị từ chối.";
  if (c.securityContext?.allowPrivilegeEscalation !== false) return "Thiếu allowPrivilegeEscalation: false trong securityContext của container.";
  return true;
});
const labelsMatch = k8s(({ dep, svc }) => {
  const labels = dep.spec.template.metadata?.labels ?? {};
  const has = (sel) => sel && Object.keys(sel).length > 0 && Object.entries(sel).every(([k, v]) => labels[k] === v);
  if (!has(dep.spec.selector?.matchLabels)) return "selector.matchLabels của Deployment không khớp labels của pod.";
  if (!svc) return "Không tìm thấy Service.";
  return has(svc.spec?.selector) ? true : "selector của Service không khớp labels của pod, nên Service không có pod nào phía sau.";
});
const writable = (dir) => k8s(({ pod, c }) => {
  const mounts = c.volumeMounts ?? [];
  if (mounts.some((m) => m.mountPath?.replace(/\/$/, "") === "/app")) return "Gắn volume đè lên /app là che mất toàn bộ file chạy của app.";
  const m = mounts.find((x) => { const p = x.mountPath?.replace(/\/$/, ""); return p && (p === dir || dir.startsWith(p + "/")); });
  if (!m) return `Chưa có volume nào gắn vào ${dir}.`;
  const v = (pod.volumes ?? []).find((x) => x.name === m.name);
  if (!v) return `volumeMount "${m.name}" không có volume cùng tên trong spec.volumes.`;
  if (m.readOnly === true) return `Volume "${m.name}" đang gắn chỉ đọc.`;
  if ("emptyDir" in v) return true;
  if (v.persistentVolumeClaim && pod.securityContext?.fsGroup === undefined) return "Volume từ PVC thường thuộc root. Thêm fsGroup trong securityContext của pod để user app ghi được.";
  return v.configMap || v.secret ? "ConfigMap và Secret gắn vào pod là chỉ đọc." : true;
});
const graceful = ({ shutdown, minPreStop }) => k8s(({ pod, c }) => {
  const pre = c.lifecycle?.preStop;
  if (!pre) return "Chưa có lifecycle.preStop, nên app nhận SIGTERM trong khi traffic vẫn còn đổ vào.";
  if (pre.exec) return "Image chiseled không có shell và lệnh sleep, preStop kiểu exec sẽ thất bại. Dùng action sleep của Kubernetes.";
  const wait = seconds(pre.sleep?.seconds);
  if (!wait) return "preStop cần dạng sleep: { seconds: … }.";
  if (wait < minPreStop) return `preStop chỉ ${wait} giây, trong khi load balancer cần tới ${minPreStop} giây để gỡ pod.`;
  const grace = seconds(pod.terminationGracePeriodSeconds) ?? 30;
  if (grace <= wait + shutdown) return `terminationGracePeriodSeconds là ${grace}, mà preStop ${wait} cộng thời gian tắt của app ${shutdown} đã là ${wait + shutdown}. Pod sẽ bị SIGKILL giữa chừng.`;
  return true;
});
const rollout = (replicas) => k8s(({ dep }) => {
  if (!(Number(dep.spec.replicas ?? 1) >= replicas)) return `Cần ít nhất ${replicas} replica.`;
  const r = dep.spec.strategy;
  if (r?.type === "Recreate") return "Recreate tắt hết pod cũ rồi mới bật pod mới, tức là có khoảng dừng.";
  const u = r?.rollingUpdate?.maxUnavailable;
  if (u === undefined) return "Chưa đặt maxUnavailable. Mặc định 25%, tức là được phép thiếu pod trong lúc deploy.";
  if (parseInt(u, 10) !== 0) return `maxUnavailable đang là ${u}. Đặt 0 để luôn đủ pod phục vụ.`;
  const s = r.rollingUpdate.maxSurge;
  return s !== undefined && parseInt(s, 10) === 0 ? "maxSurge và maxUnavailable cùng bằng 0 thì rollout không chạy được." : true;
});

/* ---------- Đọc T-SQL ở mức đủ để kiểm một script migration ---------- */

const tsql = (src) => src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--.*$/gm, " ");
const batches = (src) => tsql(src).split(/^\s*GO\s*;?\s*$/im).map((b) => b.replace(/\s+/g, " ").trim()).filter(Boolean);

export default {
  level: "middle",
  topic: "devops",
  goal: "Đóng gói một service .NET 10 thành image gọn, chạy không cần quyền root, triển khai lên Kubernetes mà không rơi request nào, và đổi schema trong lúc bản cũ vẫn đang chạy.",
  before: [
    "Viết được API ASP.NET Core có `BackgroundService` và health check (Junior và Middle, module ASP.NET Core và Concurrency).",
    "Tạo và chạy được migration của EF Core trên máy mình (Junior, module EF Core).",
    "Dùng được dòng lệnh Linux cơ bản và đã từng chạy `docker run`.",
  ],
  primer: {
    title: "Nền cần có: image, container và pod",
    sections: [
      {
        h: "Image là các lớp chồng lên nhau",
        p: [
          "Mỗi lệnh `COPY` hoặc `RUN` trong Dockerfile tạo ra một lớp (layer) chỉ đọc. Lần build sau, Docker dùng lại lớp cũ nếu lệnh **và** mọi file nó đụng tới không đổi. Một lớp phải làm lại thì mọi lớp phía sau cũng phải làm lại.",
          "Xóa file ở lớp sau không làm image nhỏ đi, vì file vẫn nằm trong lớp trước. Vì vậy mật khẩu lỡ `COPY` vào rồi `RUN rm` vẫn bị lộ.",
        ],
      },
      {
        h: "Container là một process, và process có PID 1",
        p: [
          "Container chạy một process chính. Muốn dừng, hệ thống gửi tín hiệu **SIGTERM** cho process đó, chờ một lúc, rồi gửi **SIGKILL**. SIGTERM là lời báo trước, app có cơ hội dọn dẹp. SIGKILL thì không.",
          "Nếu `ENTRYPOINT` viết dạng chuỗi, process chính là `/bin/sh` chứ không phải app của bạn, và lời báo trước thường không tới nơi.",
        ],
      },
      {
        h: "Bốn thứ của Kubernetes dùng trong module này",
        list: [
          "**Pod**: một hoặc vài container chạy cùng nhau. Pod bị thay liên tục, đừng coi nó là máy chủ cố định.",
          "**Deployment**: giữ cho đủ số pod và thay pod cũ bằng pod mới từng chút một (rolling update).",
          "**Service**: một địa chỉ ổn định, chia traffic cho các pod đang sẵn sàng.",
          "**Probe**: Kubernetes gọi thử vào pod. Readiness hỏi “nhận khách được chưa”, trượt thì ngừng gửi traffic. Liveness hỏi “còn sống không”, trượt thì khởi động lại container.",
        ],
      },
    ],
    more: { t: "Kubernetes Basics, bài thực hành có sẵn cluster trên trình duyệt hoặc máy bạn", u: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
  },

  lessons: {
    "m-docker": {
      can: "Tự viết Dockerfile cho một solution nhiều project: sửa code thì không restore lại, image chạy thật không có SDK, không chạy bằng root.",
      master: ["M4"],
      minutes: 55,
      sections: [
        {
          h: "Vì sao sửa một dòng mà build 12 phút",
          p: [
            "`COPY . .` đứng đầu nghĩa là mọi file trong repo cùng nằm một lớp. Sửa một dòng code là lớp đó đổi, kéo theo `dotnet restore` tải lại toàn bộ gói NuGet.",
            "Hãy xếp lệnh theo tần suất thay đổi. Danh sách gói đổi vài lần mỗi tháng, code đổi vài chục lần mỗi ngày. Vậy chép các file khai báo gói trước, restore, rồi mới chép code.",
            "File khai báo gồm: mọi `.csproj` mà project cần (kể cả project được tham chiếu), `Directory.Packages.props`, `Directory.Build.props`, `nuget.config`, `global.json` nếu có. Thiếu một file là restore lỗi hoặc ra phiên bản khác.",
          ],
        },
        {
          h: "Multi-stage: build một nơi, chạy một nơi",
          p: [
            "Image `sdk` có trình biên dịch, NuGet và cả source của bạn. Chạy thật chỉ cần runtime. Multi-stage build dùng `sdk` để publish, rồi chép đúng thư mục kết quả sang image `aspnet`. Mọi thứ ở stage đầu bị bỏ lại.",
            "Image nhỏ thì pod mới khởi động nhanh hơn, vì node phải tải image trước khi chạy. Ít thứ bên trong cũng có nghĩa là ít lỗ hổng phải vá.",
          ],
        },
        {
          h: "Chọn image nền",
          table: {
            head: ["Tag (.NET 10)", "Có gì", "Khi nào chọn"],
            rows: [
              ["`aspnet:10.0`", "Ubuntu 24.04 đầy đủ, có shell, ICU, tzdata", "Mặc định an toàn để bắt đầu"],
              ["`aspnet:10.0-noble-chiseled`", "Không shell, không trình quản lý gói, chạy non-root sẵn, **không có ICU và tzdata**", "API không cần văn hóa hay múi giờ"],
              ["`aspnet:10.0-noble-chiseled-extra`", "Như trên, thêm ICU và tzdata", "App cần vi-VN hoặc giờ Việt Nam"],
              ["`aspnet:10.0-alpine`", "Dùng musl thay glibc, không có ICU và tzdata", "Khi đã kiểm tra mọi thư viện native chạy được trên musl"],
            ],
          },
          after: ["Thiếu ICU thì app chạy ở chế độ invariant: `new CultureInfo(\"vi-VN\")` ném `CultureNotFoundException`. Thiếu tzdata thì `TimeZoneInfo.FindSystemTimeZoneById(\"Asia/Ho_Chi_Minh\")` ném `TimeZoneNotFoundException`. Cả hai chỉ lộ ra khi đoạn code đó chạy."],
        },
        {
          h: "Non-root và ENTRYPOINT dạng mảng",
          p: [
            "Từ .NET 8, image có sẵn user `app` nhưng mặc định **vẫn chạy bằng root**. Bạn phải tự viết `USER $APP_UID`. Riêng image chiseled thì non-root sẵn.",
            "Viết `ENTRYPOINT [\"dotnet\", \"Shop.Api.dll\"]` với dấu nháy kép. Dạng chuỗi chạy qua `/bin/sh`: app có thể không nhận được SIGTERM, và trên image chiseled thì không khởi động nổi vì không có shell.",
          ],
        },
        {
          h: ".dockerignore",
          p: ["File này quyết định những gì được gửi cho Docker trước khi build. Thiếu nó, `COPY . .` chép cả `bin`, `obj` từ máy Windows vào image Linux (nguồn của những lỗi restore khó hiểu), chép `.git` và cả `.env`. Lưu ý cú pháp khác `.gitignore`: `bin` chỉ khớp thư mục ở gốc, muốn mọi cấp phải viết `**/bin`."],
        },
      ],
      fix: {
        title: "Dockerfile của bài, sau khi sửa",
        lang: "dockerfile",
        code: cs`FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Đổi vài lần mỗi tháng: chép trước để giữ cache của restore
COPY Api.csproj ./
RUN dotnet restore

# Đổi mỗi ngày: chép sau
COPY . .
RUN dotnet publish -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
ENTRYPOINT ["dotnet", "Api.dll"]`,
        why: ["Sửa code chỉ làm lại từ `COPY . .` trở xuống.", "`--no-restore` để publish báo lỗi ngay nếu lớp restore phía trên thiếu gì đó, thay vì âm thầm restore lại."],
      },
      mistakes: [
        { wrong: "`COPY src/*/*.csproj ./` cho nhanh. Docker gom mọi file vào một thư mục, mất cấu trúc, `ProjectReference` trỏ vào chỗ không có.", right: "Chép từng `.csproj` vào đúng thư mục của nó, hoặc `COPY --parents src/**/*.csproj ./` nếu bản BuildKit của bạn hỗ trợ." },
        { wrong: "Đưa mật khẩu NuGet riêng vào bằng `ARG` hoặc `ENV`.", right: "Dùng `RUN --mount=type=secret`. `ARG` và `ENV` đều đọc lại được từ lịch sử của image." },
      ],
      followUp: "Đừng thêm shell vào image chạy thật chỉ để debug. Trên Kubernetes dùng `kubectl debug -it <pod> --image=busybox --target=<container>` để gắn một container tạm có đủ công cụ, dùng chung process namespace với app. Muốn soi .NET thì chạy `dotnet-monitor` làm sidecar, hoặc gắn container tạm có `dotnet-dump`, `dotnet-counters` và chia sẻ thư mục `/tmp`, nơi runtime mở cổng chẩn đoán. Và trước khi phải vào tận nơi, log ra stdout, metric và trace phải trả lời được phần lớn câu hỏi.",
      sources: [{ t: "Các biến thể image .NET (dotnet-docker)", u: "https://github.com/dotnet/dotnet-docker/blob/main/documentation/image-variants.md" }],
      practice: [
        {
          type: "text",
          title: "Dockerfile cho solution nhiều project",
          minutes: 25,
          lang: "dockerfile",
          brief: [
            "Repo có cấu trúc dưới đây. Build context là thư mục gốc.",
            "- `Directory.Packages.props` (phiên bản gói nằm hết ở đây)",
            "- `src/Shop.Api/Shop.Api.csproj`, tham chiếu `src/Shop.Domain/Shop.Domain.csproj`",
            "- `tests/Shop.Tests/Shop.Tests.csproj`",
            "Viết lại Dockerfile sao cho:",
            "- Sửa một file `.cs` thì không phải restore lại. Image chạy thật không có SDK và source.",
            "- App xuất hóa đơn định dạng vi-VN và tính giờ theo `Asia/Ho_Chi_Minh`.",
            "- Cluster bật `runAsNonRoot`, chỉ chấp nhận user ghi bằng số hoặc image đã non-root sẵn.",
            "- App nhận được SIGTERM khi bị dừng.",
          ],
          starter: `FROM mcr.microsoft.com/dotnet/sdk:latest
WORKDIR /app
COPY . .
RUN dotnet restore src/Shop.Api/Shop.Api.csproj
RUN dotnet publish src/Shop.Api/Shop.Api.csproj -o /app/publish
ENV DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1
ENTRYPOINT dotnet /app/publish/Shop.Api.dll
`,
          rules: [
            { name: "Build bằng sdk, chạy bằng aspnet", why: "Hai stage tách nhau thì SDK, NuGet cache và source không đi theo lên production.", test: twoStages },
            { name: "Image ghi rõ .NET 10", why: "Tag latest khiến hai lần build cùng một commit cho ra hai kết quả khác nhau.", test: pinned },
            { name: "Sửa code không làm restore lại", why: "Trước lệnh restore chỉ nên có các file khai báo gói, đặt đúng thư mục của chúng.", test: restoreCached(["src/Shop.Api/Shop.Api.csproj", "src/Shop.Domain/Shop.Domain.csproj"], ["Directory.Packages.props"]) },
            { name: "Chép code rồi mới publish", why: "Source phải có mặt trong stage build trước khi publish chạy.", test: publishAfterCode },
            { name: "Stage chạy chỉ lấy kết quả publish", why: "Đường dẫn trong COPY --from phải trùng với nơi publish ghi ra.", test: takesOutput },
            { name: "Không chạy bằng root", why: "Có sẵn user app trong image không có nghĩa là nó đang được dùng.", test: nonRoot },
            { name: "Dùng được vi-VN và giờ Việt Nam", why: "Image alpine và chiseled thường bỏ ICU và tzdata để nhỏ hơn. Hãy đọc kỹ bảng chọn image.", test: vietnamese },
            { name: "App là process chính, nhận được SIGTERM", why: "ENTRYPOINT dạng chuỗi chạy qua /bin/sh.", test: execEntry("Shop.Api.dll") },
          ],
          solution: `FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Chỉ những file quyết định danh sách gói
COPY Directory.Packages.props ./
COPY src/Shop.Domain/Shop.Domain.csproj src/Shop.Domain/
COPY src/Shop.Api/Shop.Api.csproj src/Shop.Api/
RUN dotnet restore src/Shop.Api/Shop.Api.csproj

# Phần đổi hằng ngày, không kéo theo thư mục tests
COPY src/ src/
RUN dotnet publish src/Shop.Api/Shop.Api.csproj -c Release -o /out --no-restore

# -extra vì app cần ICU (vi-VN) và tzdata (Asia/Ho_Chi_Minh)
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
ENTRYPOINT ["dotnet", "Shop.Api.dll"]
`,
          hints: [
            "Viết hai lệnh `FROM` trước. Ở stage build, tự hỏi: `dotnet restore` cần đọc những file nào? Chỉ chép đúng những file đó, giữ nguyên cấu trúc thư mục.",
          ],
          debrief: "`COPY src/ src/` thay cho `COPY . .` có thêm một lợi ích: sửa test hay README không làm build lại. Dùng `aspnet:10.0` thường thay cho bản chiseled cũng đạt, đổi lại image to hơn và có shell. Khi CI chạy trên máy mới mỗi lần, cache trên đĩa không còn; phải bật cache từ registry (`docker buildx build --cache-from … --cache-to …`) thì thứ tự lệnh đẹp mới có tác dụng.",
        },
        {
          type: "text",
          title: ".dockerignore",
          minutes: 8,
          lang: "text",
          brief: [
            "Cùng repo ở phần trên. Viết `.dockerignore` để build context chỉ còn thứ cần cho build.",
            "- Loại `bin`, `obj` ở **mọi cấp**, thư mục `.git`, file `.env` và mọi biến thể như `.env.local`.",
            "- Giữ source, các file `.csproj` và `Directory.Packages.props`.",
            "Bộ kiểm tra áp file của bạn lên một danh sách đường dẫn thật theo đúng luật khớp của Docker.",
          ],
          starter: `bin
obj
*.md
`,
          rules: [
            { name: "Loại kết quả build ở mọi cấp", why: "Luật của Docker khớp từ gốc context. Viết bin chỉ loại thư mục bin nằm ngay ở gốc.", test: ignoreRule(["src/Shop.Api/bin/Debug/net10.0/Shop.Api.dll", "src/Shop.Api/obj/project.assets.json", "tests/Shop.Tests/bin/Debug/x.dll", "src/Shop.Domain/obj/a.json"], []) },
            { name: "Loại lịch sử git", why: "Thư mục .git có thể nặng hơn cả source, và thay đổi ở mỗi commit nên phá cache.", test: ignoreRule([".git/HEAD", ".git/objects/ab/cdef"], []) },
            { name: "Loại file bí mật", why: "Một lần COPY . . là mật khẩu nằm trong lớp image, ai kéo image về cũng đọc được.", test: ignoreRule([".env", ".env.local", "src/Shop.Api/.env"], []) },
            { name: "Giữ đủ file để build", why: "Loại quá tay thì restore hoặc publish lỗi, thường với thông báo khó hiểu.", test: ignoreRule([], ["Directory.Packages.props", "src/Shop.Api/Shop.Api.csproj", "src/Shop.Api/Program.cs", "src/Shop.Domain/Order.cs", "src/Shop.Domain/Shop.Domain.csproj", "src/Shop.Api/appsettings.json", "src/Shop.Domain/Binding.cs"]) },
          ],
          solution: `**/bin
**/obj
.git
**/.env
**/.env.*
**/.vs
**/node_modules
*.md
`,
          hints: ["Tiền tố `**/` nghĩa là “ở bất kỳ cấp nào, kể cả gốc”."],
          debrief: "`.dockerignore` là lớp bảo vệ cuối cho file bí mật, không phải lớp duy nhất. Bí mật nên nằm ngoài repo ngay từ đầu.",
        },
      ],
      recall: [
        {
          q: "Dockerfile chép đủ `.csproj` rồi restore, sau đó `COPY . .` và publish. Bạn nâng phiên bản một gói trong `Directory.Packages.props`, file này không được chép ở bước đầu. Chuyện gì dễ xảy ra?",
          options: [
            { t: "Lớp restore vẫn dùng cache cũ, hoặc restore lỗi vì không thấy phiên bản", ok: true, why: "Restore không nhìn thấy file quyết định phiên bản. Mọi file ảnh hưởng tới restore phải nằm trước lệnh restore." },
            { t: "Docker tự nhận ra vì nó đọc nội dung mọi file trong context", why: "Docker chỉ xét những file mà lệnh `COPY` đó đụng tới." },
            { t: "Không sao, vì `dotnet publish` luôn restore lại từ đầu", why: "Có restore lại thì cũng mất luôn lợi ích của cache, và với `--no-restore` thì build lỗi." },
            { t: "Image chạy thật chứa cả hai phiên bản của gói đó", why: "Image chạy thật chỉ nhận thư mục publish, trong đó mỗi gói có một phiên bản." },
          ],
        },
        {
          q: "Một API tính giờ giao hàng theo `Asia/Ho_Chi_Minh` chạy tốt trên máy dev, lên `aspnet:10.0-noble-chiseled` thì vài endpoint trả 500. Sửa thế nào là hợp lý nhất?",
          options: [
            { t: "Chuyển sang tag có đuôi `-extra`", ok: true, why: "Bản chiseled thường không có tzdata và ICU. Bản `-extra` thêm đúng hai thứ đó, vẫn không có shell và non-root." },
            { t: "Cài thêm bằng `RUN apt-get install tzdata`", why: "Image chiseled không có shell lẫn trình quản lý gói, nên lệnh `RUN` này không chạy được." },
            { t: "Đặt `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`", why: "Biến này tắt văn hóa, không thêm dữ liệu múi giờ. Vấn đề còn nặng hơn nếu app cần vi-VN." },
            { t: "Cộng cứng 7 giờ vào giờ UTC trong code", why: "Việt Nam hiện không đổi giờ nên phép cộng ra đúng, nhưng định dạng vi-VN vẫn hỏng và code phải sửa ở mọi chỗ." },
          ],
        },
      ],
    },

    "m-net8-port": {
      can: "Nhìn một pod Running mà không nhận traffic, lần ra chỗ lệch cổng hoặc lệch quyền, và sửa manifest cho khớp với image .NET 10.",
      master: ["M4", "M1"],
      minutes: 50,
      sections: [
        {
          h: "Image đổi gì từ .NET 8",
          table: {
            head: ["", "Tới .NET 7", "Từ .NET 8"],
            rows: [
              ["Cổng mặc định", "80, qua `ASPNETCORE_URLS`", "8080, qua `ASPNETCORE_HTTP_PORTS`"],
              ["User có sẵn", "Không", "`app`, UID nằm trong biến `APP_UID` (1654)"],
              ["User mặc định khi chạy", "root", "**Vẫn là root**, trừ image chiseled"],
            ],
          },
          after: ["Hai thay đổi này đi cùng nhau. Trên Linux, process không phải root theo mặc định không mở được cổng dưới 1024, nên muốn chạy non-root thì phải rời cổng 80. Từ .NET 10, tag không ghi hệ điều hành là Ubuntu 24.04 thay cho Debian."],
        },
        {
          h: "Đi theo đường của một request",
          p: ["Có bốn con số cổng, và chúng phải khớp nhau theo từng cặp:"],
          list: [
            "**App nghe ở đâu**: log ghi `Now listening on: http://[::]:8080`. Đây là sự thật gốc, mọi thứ khác phải theo nó.",
            "**Probe gọi vào đâu**: `readinessProbe.httpGet.port`. Lệch thì pod Running mãi mà không Ready.",
            "**Service chuyển vào đâu**: `targetPort`. Lệch thì probe xanh nhưng traffic thật bị từ chối.",
            "**Người khác gọi Service ở đâu**: `port`. Cứ để 80, các service khác không cần biết bên trong đổi gì.",
          ],
          after: ["`EXPOSE` và `containerPort` chỉ là tài liệu. Ghi sai chúng không chặn được gì, ghi đúng cũng không mở được gì. Dù vậy hãy giữ cho đúng, vì người đọc và công cụ tin vào chúng."],
        },
        {
          h: "Đặt tên cho cổng",
          p: ["Khai báo `name: http` ở `containerPort`, rồi để probe và `targetPort` trỏ tới tên `http`. Lần sau đổi cổng chỉ sửa một chỗ."],
        },
        {
          h: "runAsNonRoot kiểm tra bằng số",
          p: [
            "`runAsNonRoot: true` bảo kubelet từ chối container chạy bằng root. Kubelet chỉ biết chắc điều đó khi user của image là một **con số**. `USER app` là tên, kubelet không mở image ra để tra, nên báo `image has non-numeric user`. Viết `USER $APP_UID`, hoặc đặt `runAsUser: 1654` trong manifest.",
          ],
        },
        {
          h: "Non-root thì không ghi được vào /app",
          p: [
            "File trong image do root sở hữu, user `app` chỉ đọc. App ghi log, file upload tạm hay SQLite vào `/app` sẽ gặp `UnauthorizedAccessException`, và chỉ gặp ở môi trường đã bật non-root.",
            "Log thì ghi ra stdout. File tạm thì gắn volume `emptyDir` vào đúng thư mục cần ghi. File phải sống lâu hơn pod thì đưa lên object storage, hoặc PVC kèm `fsGroup` để nhóm của app có quyền ghi.",
          ],
        },
      ],
      fix: {
        title: "Sửa Dockerfile và manifest cho khớp nhau",
        lang: "yaml",
        code: `# Dockerfile: USER $APP_UID thay cho USER app, EXPOSE 8080
# deployment.yaml
containers:
  - name: api
    ports:
      - { name: http, containerPort: 8080 }
    readinessProbe:
      httpGet: { path: /health/ready, port: http }
    livenessProbe:
      httpGet: { path: /health/live, port: http }
    securityContext:
      runAsNonRoot: true
      allowPrivilegeEscalation: false
---
# service.yaml
ports:
  - port: 80          # các service khác vẫn gọi http://api
    targetPort: http  # tên cổng trong pod`,
        why: ["Đặt `ASPNETCORE_HTTP_PORTS=80` cũng làm staging chạy lại, nhưng buộc app chạy bằng root, nên chỉ dùng để chữa cháy.", "Nâng base image phải đi kèm đọc danh sách breaking change của **mọi** bản ở giữa, ở đây là 7, 8, 9 và 10."],
      },
      mistakes: [
        { wrong: "Thấy pod không Ready thì tăng `initialDelaySeconds` lên 120.", right: "Xem app nghe cổng nào (`kubectl logs`) và probe gọi cổng nào (`kubectl describe pod`) trước. Chờ lâu hơn không làm cổng sai thành đúng." },
        { wrong: "Để mặc định bằng root cho dễ ghi file.", right: "Root trong container cộng với một lỗ hổng kernel là root trên node. Gắn `emptyDir` cho thư mục cần ghi chỉ tốn sáu dòng YAML." },
      ],
      followUp: "Tốt nhất là đừng ghi log ra file: ghi stdout, Kubernetes và bộ thu log lo phần còn lại. Nếu buộc phải ghi, có hai cách. Trong Dockerfile, khi còn là root: `RUN mkdir -p /app/logs && chown $APP_UID /app/logs`, rồi mới tới `USER $APP_UID`. Chỉ giao đúng thư mục đó, không `chown -R` cả `/app`, để app bị chiếm quyền cũng không sửa được file chạy của chính nó. Image chiseled không có shell nên tạo thư mục ở stage build rồi `COPY --chown`. Cách thứ hai là gắn `emptyDir` vào `/app/logs`; cách này bắt buộc khi bật `readOnlyRootFilesystem`.",
      sources: [
        { t: "Secure your .NET cloud apps with rootless Linux Containers", u: "https://devblogs.microsoft.com/dotnet/securing-containers-with-rootless/" },
        { t: "Default .NET container tags now use Ubuntu", u: "https://learn.microsoft.com/en-us/dotnet/core/compatibility/containers/10.0/default-images-use-ubuntu" },
      ],
      practice: [
        {
          type: "steps",
          title: "Pod Running nhưng khách nhận 503",
          minutes: 12,
          brief: [
            "Service in thẻ nhân viên vừa nâng từ .NET 6 lên .NET 10. Trên staging pod Running, khách nhận 503. Mở bằng chứng rồi kết luận. Bạn được mở tối đa 3 mục.",
          ],
          budget: 3,
          evidence: [
            {
              id: "describe", title: "kubectl describe pod", key: true,
              body: `Status:    Running
Restart Count: 0
Ready:     False
Readiness: http-get http://:http/health/ready  delay=5s period=10s
Ports:     http 80/TCP
Events:
  Warning  Unhealthy  4m (x24)  kubelet
  Readiness probe failed: Get "http://10.4.2.17:80/health/ready":
  dial tcp 10.4.2.17:80: connect: connection refused`,
            },
            {
              id: "logs", title: "kubectl logs", key: true,
              body: `info: Microsoft.Hosting.Lifetime[14]
      Now listening on: http://[::]:8080
info: Microsoft.Hosting.Lifetime[0]
      Application started. Press Ctrl+C to shut down.
info: Microsoft.Hosting.Lifetime[0]
      Hosting environment: Staging`,
            },
            {
              id: "endpoints", title: "kubectl get endpointslices",
              body: `NAME          PORTS   ENDPOINTS
badge-x7k2p   80      10.4.2.17 (ready: false), 10.4.3.9 (ready: false)`,
            },
            {
              id: "cpu", title: "CPU và RAM của pod",
              body: `NAME              CPU     MEMORY
badge-6c9f-abcde  3m      74Mi
badge-6c9f-fghij  2m      71Mi
Giới hạn: 500m, 512Mi`,
            },
            {
              id: "db", title: "Trạng thái database",
              body: `Kết nối: 14 / 200. Truy vấn chậm nhất 5 phút qua: 12 ms.`,
            },
          ],
          steps: [
            {
              kind: "one",
              q: "Nguyên nhân gốc là gì?",
              options: [
                { t: "App nghe 8080, probe và Service vẫn trỏ vào 80", ok: true, why: "Log cho thấy app khỏe và nghe 8080, probe bị `connection refused` ở cổng 80. Không Ready thì Service không có pod nào để gửi traffic, nên khách nhận 503." },
                { t: "App khởi động chậm hơn 5 giây `delay` của probe", why: "Probe đã thử 24 lần trong 4 phút. App chậm thì các lần sau đã qua." },
                { t: "Endpoint `/health/ready` trả lỗi vì database chậm", why: "Khi đó thông báo sẽ là mã HTTP 503, không phải `connection refused`. Chưa có kết nối nào tới được app." },
                { t: "Container bị giới hạn CPU nên không kịp trả lời probe", why: "Thiếu CPU gây timeout. `connection refused` nghĩa là không có ai nghe ở cổng đó." },
              ],
            },
            {
              kind: "one",
              q: "Manifest dùng tên cổng `http` cho cả probe lẫn `targetPort`. Cần sửa ít nhất mấy chỗ để staging chạy lại mà vẫn giữ non-root?",
              options: [
                { t: "Một chỗ: `containerPort` của cổng tên `http` thành 8080", ok: true, why: "Probe và `targetPort` trỏ theo tên nên tự đi theo. Đây là lý do nên đặt tên cho cổng." },
                { t: "Ba chỗ: `containerPort`, cổng của probe và `targetPort`", why: "Chỉ đúng khi cả ba ghi bằng số. Ở đây probe ghi `http://:http/…`, tức là dùng tên." },
                { t: "Một chỗ: thêm `ASPNETCORE_HTTP_PORTS=80` cho container", why: "Chạy được khi còn là root. Giữ non-root thì app không mở được cổng 80." },
                { t: "Một chỗ: đổi `EXPOSE 80` thành `EXPOSE 8080` trong Dockerfile", why: "`EXPOSE` chỉ là ghi chú trong image, Kubernetes không đọc nó để chuyển traffic." },
              ],
            },
          ],
          debrief: "Ba chữ `connection refused` đã thu hẹp vấn đề rất nhiều: mạng tới được pod nhưng không ai nghe ở cổng đó. `timeout` thì thường là tường lửa hoặc app nghẽn, còn mã 5xx nghĩa là app đã trả lời.",
        },
        {
          type: "text",
          title: "Sửa manifest cho image .NET 10",
          minutes: 20,
          lang: "yaml",
          brief: [
            "Service in thẻ nhân viên dùng image .NET 10 với `USER $APP_UID`. App ghi file ảnh tạm vào `/app/uploads` trước khi đẩy lên object storage, mất file tạm khi pod chết cũng không sao.",
            "Sửa manifest để:",
            "- Cổng của probe và Service khớp với app. App giữ cổng mặc định của image .NET 10. Service khác vẫn gọi `http://badge` ở cổng 80.",
            "- Readiness gọi `/health/ready` (có kiểm tra database), liveness gọi `/health/live` (không kiểm tra gì bên ngoài).",
            "- Chạy với `runAsNonRoot` và không cho leo thang quyền.",
            "- App ghi được vào `/app/uploads`.",
          ],
          starter: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: badge
spec:
  replicas: 2
  selector:
    matchLabels: { app: badge }
  template:
    metadata:
      labels: { app: badge }
    spec:
      containers:
        - name: badge
          image: registry.local/badge:2.0.0
          ports:
            - containerPort: 80
          readinessProbe:
            httpGet: { path: /health/ready, port: 80 }
          livenessProbe:
            httpGet: { path: /health/ready, port: 80 }
          securityContext:
            runAsNonRoot: true
            runAsUser: 0
---
apiVersion: v1
kind: Service
metadata:
  name: badge
spec:
  selector: { app: badge }
  ports:
    - port: 80
      targetPort: 80
`,
          rules: [
            { name: "Mọi cổng khớp với nơi app đang nghe", why: "Đi theo đường của request: app nghe cổng nào thì probe và targetPort phải trỏ vào đó, còn port của Service giữ 80.", test: portRule },
            { name: "Liveness và readiness hỏi hai câu khác nhau", why: "Database chậm thì ngừng nhận khách là đúng, còn khởi động lại mọi pod chỉ làm database khổ hơn.", test: probePaths("/health/live", "/health/ready") },
            { name: "Không root, không leo thang quyền", why: "runAsNonRoot và runAsUser: 0 mâu thuẫn nhau, kubelet sẽ từ chối tạo container.", test: secured },
            { name: "Ghi được vào /app/uploads", why: "File trong image thuộc root. Thư mục cần ghi phải là một volume, gắn vào đúng thư mục đó chứ không đè lên cả /app.", test: writable("/app/uploads") },
            { name: "Service tìm thấy pod", why: "Service và Deployment chọn pod bằng label. Lệch một chữ là không có pod nào phía sau.", test: labelsMatch },
          ],
          solution: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: badge
spec:
  replicas: 2
  selector:
    matchLabels: { app: badge }
  template:
    metadata:
      labels: { app: badge }
    spec:
      containers:
        - name: badge
          image: registry.local/badge:2.0.0
          ports:
            - { name: http, containerPort: 8080 }
          readinessProbe:
            httpGet: { path: /health/ready, port: http }
          livenessProbe:
            httpGet: { path: /health/live, port: http }
          securityContext:
            runAsNonRoot: true
            allowPrivilegeEscalation: false
          volumeMounts:
            - { name: uploads, mountPath: /app/uploads }
      volumes:
        - name: uploads
          emptyDir: { sizeLimit: 1Gi }
---
apiVersion: v1
kind: Service
metadata:
  name: badge
spec:
  selector: { app: badge }
  ports:
    - port: 80
      targetPort: http
`,
          hints: ["Sửa theo đường của request, từ trong ra ngoài: cổng của container, hai probe, `targetPort`. Phần ghi file cần hai mẩu khớp tên nhau: `volumes` của pod và `volumeMounts` của container."],
          debrief: "`sizeLimit` không bắt buộc nhưng nên có: thiếu nó, một lỗi quên xóa file tạm sẽ ăn hết đĩa của node và kéo theo các pod khác. Bước tiếp theo là `readOnlyRootFilesystem: true`; khi đó cần thêm `emptyDir` cho `/tmp`, vì runtime .NET dùng thư mục này.",
        },
      ],
      recall: [
        {
          q: "Probe đều xanh, pod Ready, nhưng gọi qua Service thì `connection refused`. Kiểm tra gì trước?",
          options: [
            { t: "`targetPort` của Service", ok: true, why: "Probe gọi thẳng vào pod nên không đi qua Service. Probe xanh mà Service hỏng thì chỗ lệch nằm giữa hai thứ này." },
            { t: "`containerPort` của container", why: "Trường này chỉ là khai báo. Sai số ở đây không chặn traffic, trừ khi có nơi trỏ tới tên cổng." },
            { t: "`EXPOSE` trong Dockerfile", why: "Chỉ là tài liệu trong image, Kubernetes không dùng để định tuyến." },
            { t: "`initialDelaySeconds` của readiness", why: "Pod đã Ready rồi, nên thời điểm bắt đầu probe không còn liên quan." },
          ],
        },
        {
          q: "Team đưa kiểm tra database vào liveness probe cho “chắc chắn”. Database chậm 2 phút. Điều gì xảy ra?",
          options: [
            { t: "Mọi pod bị khởi động lại cùng lúc, và database gánh thêm một đợt kết nối mới", ok: true, why: "Liveness trượt thì kubelet khởi động lại container. Khởi động lại app không làm database nhanh hơn." },
            { t: "Kubernetes ngừng gửi traffic vào pod, chờ database khỏe rồi gửi lại", why: "Đó là hành vi của readiness. Liveness trượt thì container bị khởi động lại." },
            { t: "Không có gì, vì liveness chỉ chạy lúc pod khởi động", why: "Liveness chạy suốt đời container. Thứ chỉ chạy lúc khởi động là startup probe." },
            { t: "Kubernetes tạo thêm pod mới trên node khác", why: "Liveness không làm tăng số pod. Nó chỉ khởi động lại container ngay trên pod đó." },
          ],
        },
      ],
    },

    "m-shutdown": {
      can: "Làm cho service tắt êm: ngừng nhận khách trước, xong việc đang dở, trả lại việc chưa kịp làm, tất cả trong thời hạn Kubernetes cho phép.",
      master: ["M4", "M2"],
      minutes: 65,
      sections: [
        {
          h: "Hai việc chạy song song",
          p: [
            "Khi xóa một pod, Kubernetes làm **đồng thời** hai việc: gửi SIGTERM cho container, và gỡ pod khỏi danh sách nhận traffic. Việc thứ hai phải lan tới kube-proxy trên từng node và tới ingress, mất vài giây.",
            "Trong vài giây đó, app đã đóng cổng mà traffic vẫn tới. Khách nhận 502. App của bạn không sai gì cả, nó chỉ tắt quá sớm.",
          ],
        },
        {
          h: "Giữ app sống thêm vài giây",
          p: [
            "Cách đơn giản nhất không cần sửa code: `preStop`. Kubernetes chạy hook này **xong rồi mới** gửi SIGTERM. Trong lúc đó app phục vụ bình thường, còn mạng thì cập nhật xong.",
            "Từ Kubernetes 1.30, action `sleep` được bật mặc định và do kubelet thực hiện. Kiểu cũ `exec: [\"sleep\", \"10\"]` cần có lệnh `sleep` trong image, nên thất bại trên image chiseled.",
          ],
          code: `lifecycle:
  preStop:
    sleep: { seconds: 10 }`,
          lang: "yaml",
        },
        {
          h: "Khi không có preStop",
          p: [
            "Chạy trên máy ảo, sau một load balancer tự gọi health check, thì app phải tự làm việc này: chuyển `/health/ready` sang 503, chờ vài giây cho load balancer nhận ra, rồi mới đóng cổng.",
            "Chỗ đặt đoạn chờ là `IHostedLifecycleService.StoppingAsync` (từ .NET 8). Host chờ method này xong rồi mới gọi `StopAsync` của các dịch vụ, trong đó có Kestrel. Chạy thử trên .NET 10: suốt lúc `StoppingAsync` còn chờ, kết nối mới vẫn được phục vụ.",
          ],
        },
        {
          h: "Điều xảy ra bên trong host",
          list: [
            "Kestrel ngừng nhận kết nối mới và chờ request đang chạy.",
            "Các `BackgroundService` nhận tín hiệu qua `stoppingToken`. Mặc định các dịch vụ được dừng **lần lượt**, theo thứ tự ngược với lúc đăng ký.",
            "Tất cả phải xong trong `HostOptions.ShutdownTimeout`, mặc định 30 giây. Đồng hồ này tính **cả đoạn chờ trong `StoppingAsync`**. Hết giờ thì request còn lại bị cắt.",
          ],
          after: ["Vì dừng lần lượt, worker có thể chưa nhận được tín hiệu trong lúc Kestrel còn chờ một request dài. Nó sẽ tiếp tục nhận việc mới. Muốn worker ngừng nhận việc ngay thì nghe thêm `IHostApplicationLifetime.ApplicationStopping`."],
        },
        {
          h: "Phép cộng phải đúng",
          p: [
            "`terminationGracePeriodSeconds` (mặc định 30) đếm từ lúc bắt đầu xóa pod và **bao gồm cả preStop**. Hết giờ là SIGKILL. Vì vậy: `preStop + ShutdownTimeout < terminationGracePeriodSeconds`.",
            "Giữ mặc định cả hai rồi thêm `preStop` 10 giây là 10 + 30 = 40 > 30. App tưởng mình có 30 giây nhưng bị giết ở giây thứ 20.",
          ],
        },
        {
          h: "Việc nền dài",
          p: ["Không có thời hạn tắt nào đủ cho một job 20 phút. Job phải chịu được việc bị giết: trạng thái nằm trong database, chia nhỏ thành từng phần, mỗi phần xong thì ghi lại. Khi nhận tín hiệu dừng, làm nốt phần đang dở nếu ngắn, không thì trả việc lại cho hàng đợi."],
        },
      ],
      fix: {
        title: "Ba chỗ cần sửa cho một service có worker",
        code: cs`// 1. Host: đủ thời gian, và nhỏ hơn terminationGracePeriodSeconds trừ preStop
builder.Services.Configure<HostOptions>(o => o.ShutdownTimeout = TimeSpan.FromSeconds(25));

// 2. Worker: nghe tín hiệu dừng ở mọi chỗ chờ
protected override async Task ExecuteAsync(CancellationToken stoppingToken)
{
    while (!stoppingToken.IsCancellationRequested)
    {
        var message = await _queue.ReceiveAsync(stoppingToken);   // đang rảnh thì dừng ngay
        await HandleAsync(message, CancellationToken.None);       // đã nhận thì làm cho xong
    }
}

// 3. deployment.yaml
//    terminationGracePeriodSeconds: 40      # 10 preStop + 25 tắt + 5 dư
//    lifecycle.preStop.sleep.seconds: 10`,
        why: ["`HandleAsync` nhận `CancellationToken.None` vì mỗi message ở đây chỉ mất vài trăm mili giây. Việc dài hơn thời hạn tắt thì phải có đường trả lại hàng đợi, như trong bài thực hành."],
      },
      mistakes: [
        { wrong: "Bỏ qua `stoppingToken`: `while (true) { … await Task.Delay(5000); }`.", right: "Mọi lần tắt đều chờ hết thời hạn rồi bị giết. Truyền token vào mọi lệnh chờ, và để vòng lặp kiểm tra nó." },
        { wrong: "Đặt `terminationGracePeriodSeconds: 600` để chắc chắn đủ.", right: "Con số này là trần, không phải thời gian chờ, nên không làm chậm app tắt đúng. Nhưng một pod treo sẽ giữ rollout và việc gỡ node lại 10 phút. Đặt vừa đủ." },
      ],
      followUp: "Đừng cố kéo dài thời hạn tắt cho đủ 20 phút: node vẫn có thể chết bất ngờ. Thiết kế để job bị giết lúc nào cũng được. Chia job thành các phần nhỏ, ghi tiến độ vào database sau mỗi phần, và mỗi phần chạy lại không gây hại. Worker giữ việc bằng một “hợp đồng thuê” có thời hạn, gia hạn đều đặn; worker chết thì hợp đồng hết hạn và worker khác nhận tiếp từ phần cuối đã ghi. Khi nhận SIGTERM thì dừng ở ranh giới phần gần nhất và trả việc lại ngay. Job thật sự dài và tách biệt thì chạy bằng Kubernetes Job riêng, để deploy API không đụng tới nó.",
      sources: [{ t: "Container Lifecycle Hooks (Kubernetes)", u: "https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/" }],
      practice: [
        {
          type: "csharp",
          title: "Service xuất báo cáo tắt êm",
          minutes: 35,
          requires: "web",
          brief: [
            "Service chạy trên máy ảo, sau một load balancer gọi `/health/ready` mỗi giây. Mỗi lần deploy có khách bị ngắt kết nối và có job xuất báo cáo biến mất.",
            "Sửa `ReportHost` và `ExportWorker`. Các khoảng thời gian lấy từ `ShutdownPlan`:",
            "- Khi bắt đầu tắt, `/health/ready` chuyển sang 503 ngay. `/health/live` vẫn 200.",
            "- Sau đó app vẫn phục vụ request mới thêm `Drain` nữa rồi mới đóng cổng.",
            "- Request đang chạy được làm cho xong. Tổng thời gian tắt tối đa là `ShutdownTimeout`.",
            "- Worker không nhận job mới. Job đang chạy được thêm `JobGrace` để xong; quá giờ thì hủy qua token và gọi `Return` để nơi khác làm lại.",
            "- Job nào đã lấy ra cũng phải kết thúc bằng đúng một trong hai: `Complete` hoặc `Return`.",
          ],
          given: cs`public sealed class ShutdownPlan
{
    public TimeSpan Drain { get; init; } = TimeSpan.FromSeconds(5);
    public TimeSpan JobGrace { get; init; } = TimeSpan.FromSeconds(10);
    public TimeSpan ShutdownTimeout { get; init; } = TimeSpan.FromSeconds(25);
}

public interface IExportQueue
{
    Task<int> TakeAsync(CancellationToken ct);   // chờ tới khi có job
    void Complete(int job);
    void Return(int job);                        // trả lại hàng đợi cho instance khác
}

public interface IExporter
{
    // Hủy ct thì dừng giữa chừng và ném OperationCanceledException
    Task RunAsync(int job, CancellationToken ct);
}

public interface IReports { Task<string> BuildAsync(string name); }
`,
          starter: cs`public static class ReportHost
{
    // ShutdownPlan, IExportQueue, IExporter và IReports đã được đăng ký singleton
    public static void AddServices(IServiceCollection services)
    {
        services.AddHostedService<ExportWorker>();
        services.Configure<HostOptions>(o => o.ShutdownTimeout = TimeSpan.FromSeconds(1));   // cho deploy nhanh
    }

    public static void Configure(WebApplication app)
    {
        app.MapGet("/health/live", () => Results.Ok());
        app.MapGet("/health/ready", () => Results.Ok());
        app.MapGet("/reports/{name}", (string name, IReports reports) => reports.BuildAsync(name));
    }
}

public class ExportWorker(IExportQueue queue, IExporter exporter) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var job = await queue.TakeAsync(stoppingToken);
            await exporter.RunAsync(job, stoppingToken);
            queue.Complete(job);
        }
    }
}
`,
          tests: cs`Lab.Check("Đang chạy bình thường thì cả hai health check đều 200",
    "Readiness chỉ chuyển sang 503 khi app bắt đầu tắt.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.Zero });
        Expect.Equal(200, await s.Get("/health/live"), "/health/live");
        Expect.Equal(200, await s.Get("/health/ready"), "/health/ready");
    });

Lab.Check("Bắt đầu tắt thì readiness báo 503 trong khi app vẫn phục vụ",
    "Chờ ở IHostedLifecycleService.StoppingAsync (hoặc callback của ApplicationStopping): lúc này Kestrel chưa đóng cổng. Đổi trạng thái readiness trước, rồi mới chờ hết Drain.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.FromSeconds(4) });
        var stop = s.Stop();
        var ready = 200;
        for (var i = 0; i < 60 && ready == 200; i++) { await Task.Delay(50); ready = await s.Get("/health/ready"); }
        Expect.Equal(503, ready, "/health/ready ngay sau khi có lệnh tắt (0 nghĩa là cổng đã đóng)");
        Expect.Equal(200, await s.Get("/health/live"), "/health/live trong lúc chờ (0 nghĩa là cổng đã đóng)");
        Expect.Equal(200, await s.Get("/reports/nhanh"), "request mới tới sau khi readiness đã báo 503");
        await stop;
    }, 20000);

Lab.Check("Hết Drain thì app tắt hẳn, không treo",
    "Worker đang rảnh phải dừng ngay khi token bị hủy. OperationCanceledException từ TakeAsync lúc này là bình thường.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.FromMilliseconds(100) });
        await s.Stop().WaitAsync(TimeSpan.FromSeconds(10));
        Expect.Equal(0, await s.Get("/health/live"), "gọi sau khi tắt (0 nghĩa là cổng đã đóng)");
    }, 20000);

Lab.Check("Request đang chạy được làm cho xong",
    "ShutdownTimeout là trần cho cả quá trình tắt, tính cả Drain. Đặt 1 giây là cắt ngang mọi báo cáo dài hơn thế.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.FromMilliseconds(100) });
        var slow = s.Get("/reports/lau");
        await s.Reports.Started.Task;
        var stop = s.Stop();
        await Task.Delay(2500);
        s.Reports.Finish.SetResult();
        Expect.Equal(200, await slow, "báo cáo đang làm dở (0 nghĩa là kết nối bị cắt)");
        await stop;
    }, 20000);

Lab.Check("Thời hạn tắt lấy từ ShutdownPlan",
    "Cấu hình HostOptions.ShutdownTimeout bằng giá trị trong ShutdownPlan. Có thể dùng services.AddOptions<HostOptions>().Configure<ShutdownPlan>(…).",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.Zero, ShutdownTimeout = TimeSpan.FromSeconds(17) });
        var options = s.Web.App.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<HostOptions>>().Value;
        Expect.Equal(TimeSpan.FromSeconds(17), options.ShutdownTimeout, "HostOptions.ShutdownTimeout");
    });

Lab.Check("Job đang chạy được làm cho xong, không nhận job mới",
    "Đừng truyền stoppingToken vào RunAsync: nó hủy job ngay lập tức. Dùng một CancellationTokenSource riêng, chỉ hủy sau JobGrace.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.FromMilliseconds(100) });
        s.Queue.Add(1);
        await s.Exporter.Started.Task;
        var stop = s.Stop();
        await Task.Delay(700);
        s.Queue.Add(2);
        s.Exporter.Finish.SetResult();
        await stop;
        Expect.Sequence([1], s.Queue.Completed, "job đã hoàn thành");
        Expect.Sequence([], s.Queue.Returned, "job bị trả lại");
        Expect.Sequence([1], s.Queue.Taken, "job đã lấy ra khỏi hàng đợi");
    }, 20000);

Lab.Check("Job quá lâu thì hủy và trả lại hàng đợi",
    "Hết JobGrace thì hủy token của job, bắt OperationCanceledException rồi gọi Return. Không trả lại là job biến mất.",
    async () =>
    {
        await using var s = await Site.Open(new ShutdownPlan { Drain = TimeSpan.FromMilliseconds(100), JobGrace = TimeSpan.FromMilliseconds(500) });
        s.Queue.Add(1);
        await s.Exporter.Started.Task;
        await s.Stop();
        Expect.Sequence([], s.Queue.Completed, "job đã hoàn thành");
        Expect.Sequence([1], s.Queue.Returned, "job bị trả lại");
    }, 20000);

Lab.Done();

sealed class Site : IAsyncDisposable
{
    public LabWeb Web { get; private set; } = null!;
    public FakeQueue Queue { get; } = new();
    public FakeExporter Exporter { get; } = new();
    public FakeReports Reports { get; } = new();

    public static async Task<Site> Open(ShutdownPlan plan)
    {
        var s = new Site();
        s.Web = await LabWeb.StartAsync(b =>
        {
            b.Services.AddSingleton(plan);
            b.Services.AddSingleton<IExportQueue>(s.Queue);
            b.Services.AddSingleton<IExporter>(s.Exporter);
            b.Services.AddSingleton<IReports>(s.Reports);
            ReportHost.AddServices(b.Services);
        }, ReportHost.Configure);
        return s;
    }

    // Tương đương với SIGTERM: host bắt đầu tắt
    public Task Stop() => Task.Run(() => Web.App.StopAsync());

    // Mỗi lần gọi mở một kết nối mới, giống khách mới. Trả 0 khi không kết nối được hoặc bị cắt ngang.
    public async Task<int> Get(string path)
    {
        using var http = new HttpClient();
        try { using var r = await http.GetAsync(Web.Url + path); return (int)r.StatusCode; }
        catch (HttpRequestException) { return 0; }
    }

    public ValueTask DisposeAsync() => Web.DisposeAsync();
}

sealed class FakeQueue : IExportQueue
{
    private readonly System.Threading.Channels.Channel<int> _jobs = System.Threading.Channels.Channel.CreateUnbounded<int>();
    public List<int> Taken { get; } = new();
    public List<int> Completed { get; } = new();
    public List<int> Returned { get; } = new();
    public void Add(int job) => _jobs.Writer.TryWrite(job);
    public async Task<int> TakeAsync(CancellationToken ct) { var j = await _jobs.Reader.ReadAsync(ct); lock (Taken) Taken.Add(j); return j; }
    public void Complete(int job) { lock (Taken) Completed.Add(job); }
    public void Return(int job) { lock (Taken) Returned.Add(job); }
}

sealed class FakeExporter : IExporter
{
    public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Finish { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public async Task RunAsync(int job, CancellationToken ct) { Started.TrySetResult(); await Finish.Task.WaitAsync(ct); }
}

sealed class FakeReports : IReports
{
    public TaskCompletionSource Started { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Finish { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public async Task<string> BuildAsync(string name) { if (name == "lau") { Started.TrySetResult(); await Finish.Task; } return "báo cáo " + name; }
}
`,
          solution: cs`public static class ReportHost
{
    public static void AddServices(IServiceCollection services)
    {
        services.AddSingleton<Readiness>();
        services.AddHostedService<DrainService>();
        services.AddHostedService<ExportWorker>();
        services.AddOptions<HostOptions>().Configure<ShutdownPlan>((o, plan) => o.ShutdownTimeout = plan.ShutdownTimeout);
    }

    public static void Configure(WebApplication app)
    {
        app.MapGet("/health/live", () => Results.Ok());
        app.MapGet("/health/ready", (Readiness r) => r.Stopping ? Results.StatusCode(503) : Results.Ok());
        app.MapGet("/reports/{name}", (string name, IReports reports) => reports.BuildAsync(name));
    }
}

public class Readiness { public volatile bool Stopping; }

// Host chờ StoppingAsync xong rồi mới dừng Kestrel, nên cổng vẫn mở trong lúc này
public class DrainService(Readiness readiness, ShutdownPlan plan) : IHostedLifecycleService
{
    public async Task StoppingAsync(CancellationToken ct)
    {
        readiness.Stopping = true;               // load balancer thấy 503 và thôi gửi khách tới
        await Task.Delay(plan.Drain, ct);        // còn khách nào tới thì vẫn phục vụ
    }

    public Task StartingAsync(CancellationToken ct) => Task.CompletedTask;
    public Task StartAsync(CancellationToken ct) => Task.CompletedTask;
    public Task StartedAsync(CancellationToken ct) => Task.CompletedTask;
    public Task StopAsync(CancellationToken ct) => Task.CompletedTask;
    public Task StoppedAsync(CancellationToken ct) => Task.CompletedTask;
}

public class ExportWorker(IExportQueue queue, IExporter exporter, ShutdownPlan plan, IHostApplicationLifetime lifetime) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Ngừng nhận việc ngay khi app bắt đầu tắt, không đợi tới lượt mình được dừng
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, lifetime.ApplicationStopping);
        while (!stop.IsCancellationRequested)
        {
            int job;
            try { job = await queue.TakeAsync(stop.Token); }
            catch (OperationCanceledException) { return; }

            // Token riêng của job: chỉ bị hủy sau khi hết JobGrace tính từ lúc app tắt
            using var abandon = new CancellationTokenSource();
            using var _ = stop.Token.Register(() => abandon.CancelAfter(plan.JobGrace));
            try
            {
                await exporter.RunAsync(job, abandon.Token);
                queue.Complete(job);
            }
            catch (OperationCanceledException) when (abandon.IsCancellationRequested)
            {
                queue.Return(job);
            }
        }
    }
}
`,
          hints: [
            "Có ba chỗ sửa độc lập, làm từng chỗ một. Đoạn chờ: một `IHostedLifecycleService` với `StoppingAsync`. Thời hạn: `HostOptions`. Worker: token để ngừng nhận việc và token để bỏ dở job là **hai** token khác nhau.",
          ],
          debrief: "Lời giải chưa xử lý exception thường từ `RunAsync`: job lỗi cũng cần `Return` hoặc chuyển sang hàng đợi lỗi, và exception thoát khỏi `ExecuteAsync` sẽ dừng cả host. Hãy tự thêm phần đó. Một điểm nữa: `Drain + JobGrace` phải nhỏ hơn `ShutdownTimeout`. Đặt kiểm tra này ngay lúc khởi động để cấu hình sai không lọt lên production.",
        },
        {
          type: "text",
          title: "Rollout không rơi request",
          minutes: 12,
          lang: "yaml",
          brief: [
            "Một service khác chạy trên Kubernetes, image chiseled, chưa có đoạn chờ trong code. `HostOptions.ShutdownTimeout` của nó là 25 giây. Đo thực tế: ingress cần tới 8 giây để gỡ một pod.",
            "Sửa Deployment để deploy không rơi request và luôn đủ 3 pod phục vụ.",
          ],
          starter: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog
spec:
  replicas: 3
  selector:
    matchLabels: { app: catalog }
  template:
    metadata:
      labels: { app: catalog }
    spec:
      containers:
        - name: catalog
          image: registry.local/catalog:3.1.0
          ports:
            - { name: http, containerPort: 8080 }
          livenessProbe:
            httpGet: { path: /health/live, port: http }
          lifecycle:
            preStop:
              exec:
                command: ["sleep", "3"]
---
apiVersion: v1
kind: Service
metadata:
  name: catalog
spec:
  selector: { app: catalog }
  ports:
    - port: 80
      targetPort: http
`,
          rules: [
            { name: "Có readiness probe", why: "Không có readiness thì Kubernetes coi pod mới là sẵn sàng ngay khi container chạy, và gửi khách vào một app chưa khởi động xong.", test: portRule },
            { name: "Pod sống đủ lâu để ingress kịp gỡ, rồi còn đủ giờ để tắt", why: "preStop phải dài hơn thời gian gỡ pod, và terminationGracePeriodSeconds phải lớn hơn preStop cộng ShutdownTimeout. Nhớ rằng image này không có shell.", test: graceful({ shutdown: 25, minPreStop: 8 }) },
            { name: "Luôn đủ pod trong lúc thay", why: "Mặc định Kubernetes được phép thiếu tới 25% số pod trong lúc rollout.", test: rollout(3) },
          ],
          solution: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: catalog
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  selector:
    matchLabels: { app: catalog }
  template:
    metadata:
      labels: { app: catalog }
    spec:
      terminationGracePeriodSeconds: 45   # 10 preStop + 25 tắt + 10 dư
      containers:
        - name: catalog
          image: registry.local/catalog:3.1.0
          ports:
            - { name: http, containerPort: 8080 }
          readinessProbe:
            httpGet: { path: /health/ready, port: http }
          livenessProbe:
            httpGet: { path: /health/live, port: http }
          lifecycle:
            preStop:
              sleep: { seconds: 10 }
---
apiVersion: v1
kind: Service
metadata:
  name: catalog
spec:
  selector: { app: catalog }
  ports:
    - port: 80
      targetPort: http
`,
          hints: ["Viết ra ba con số trước khi sửa: thời gian gỡ pod, thời gian app tắt, và tổng của chúng. Con số thứ ba quyết định `terminationGracePeriodSeconds`."],
          debrief: "Với 3 replica, 25% của 3 là 0,75 và được làm tròn xuống 0, nên mặc định cũng không thiếu pod nào. Từ 4 replica trở lên thì có. Ghi rõ `maxUnavailable: 0` để kết quả không đổi khi ai đó tăng số replica. Muốn chắc chắn, hãy bắn tải đều trong lúc `kubectl rollout restart` và đếm số lỗi.",
        },
      ],
      recall: [
        {
          q: "`preStop` ngủ 15 giây, `ShutdownTimeout` 30 giây, `terminationGracePeriodSeconds` để mặc định. Một request cần 20 giây tới ngay trước khi pod bị xóa. Kết quả?",
          options: [
            { t: "Xong bình thường, vì request kết thúc ở giây thứ 20, trước mốc 30", ok: true, why: "Đồng hồ 30 giây bắt đầu khi xóa pod. Request này xong ở giây 20. Cấu hình vẫn sai: request 20 giây tới ở giây thứ 12 sẽ bị SIGKILL cắt ở giây 30." },
            { t: "Bị cắt ở giây thứ 15, khi `preStop` kết thúc", why: "Hết `preStop` thì app mới nhận SIGTERM, và Kestrel vẫn chờ request đang chạy." },
            { t: "Bị cắt ngay, vì Kubernetes gỡ pod khỏi Service", why: "Gỡ khỏi Service chỉ chặn kết nối mới. Kết nối đang mở vẫn chạy tiếp." },
            { t: "Xong bình thường, vì app có tổng cộng 45 giây để tắt", why: "Kết quả đúng nhưng lý do sai. `preStop` tính vào 30 giây chung, app không có 45 giây." },
          ],
        },
        {
          q: "Vì sao tắt êm vẫn chưa đủ để không mất job?",
          options: [
            { t: "Node có thể mất điện hoặc bị thu hồi mà không có SIGTERM nào", ok: true, why: "Tắt êm lo trường hợp có báo trước. Không báo trước thì chỉ trạng thái đã lưu bền vững mới cứu được." },
            { t: "ASP.NET Core không nhận được SIGTERM khi chạy trong container", why: "Nhận được, miễn là app là PID 1 (ENTRYPOINT dạng mảng) hoặc shell chuyển tiếp tín hiệu." },
            { t: "`BackgroundService` không có cách nào biết app đang tắt", why: "Nó có `stoppingToken`, và `IHostApplicationLifetime.ApplicationStopping`." },
            { t: "Kubernetes luôn gửi SIGKILL cùng lúc với SIGTERM", why: "SIGKILL chỉ tới khi hết `terminationGracePeriodSeconds`." },
          ],
        },
      ],
    },

    "m-migrate-startup": {
      can: "Đưa migration ra khỏi lúc khởi động app, và đổi tên một cột trên bảng hàng chục triệu dòng trong khi bản cũ vẫn đang phục vụ.",
      master: ["M4", "M2"],
      minutes: 60,
      sections: [
        {
          h: "Ba triệu chứng, ba nguyên nhân",
          table: {
            head: ["Triệu chứng", "Nguyên nhân"],
            rows: [
              ["`There is already an object named…`", "Bốn pod cùng đọc `__EFMigrationsHistory`, cùng thấy chưa chạy, cùng `CREATE TABLE`. EF Core 9 trở lên có khóa toàn database cho `Migrate()`, bản cũ hơn thì không"],
              ["CrashLoopBackOff", "Migration 6 phút chạy trước `app.Run()`, cổng chưa mở, liveness trượt, container bị giết giữa chừng rồi làm lại từ đầu"],
              ["`Invalid column name` ở pod cũ", "Schema đã đổi mà pod bản cũ vẫn đang phục vụ. Khóa nào cũng không giúp được chuyện này"],
            ],
          },
          after: ["Hai cái đầu là chuyện **chạy migration ở đâu**. Cái thứ ba là chuyện **viết migration thế nào**. Sửa một nửa thì vẫn còn lỗi."],
        },
        {
          h: "Migration là một bước deploy riêng",
          p: [
            "Pipeline chạy migration đúng một lần, **trước** khi thay pod. Có hai dạng đóng gói: **bundle** (`dotnet ef migrations bundle`), một file chạy được không cần SDK, hợp với tự động hóa; và **script** (`dotnet ef migrations script --idempotent`), hợp khi DBA phải đọc SQL trước.",
            "Tài khoản chạy migration có quyền đổi schema. Tài khoản của app chỉ cần đọc và ghi dữ liệu. App bị chiếm quyền thì kẻ tấn công cũng không `DROP TABLE` được.",
            "Tránh initContainer: nó chạy lại cho **mỗi** pod, tức là quay về vấn đề cũ. Dùng một Kubernetes Job hoặc một bước trong pipeline.",
          ],
        },
        {
          h: "Bản cũ và bản mới sống cùng nhau",
          p: [
            "Rolling update nghĩa là trong vài phút, và cả khi phải rollback, hai phiên bản code dùng chung một schema. Mỗi migration phải chạy được với **bản code ngay trước nó**.",
            "Quy trình expand/contract: **mở rộng** (chỉ thêm, không ai bị ảnh hưởng), **chuyển đổi** (ghi cả hai nơi, chép dữ liệu cũ, rồi đọc từ nơi mới), **thu hẹp** (xóa cái cũ khi chắc chắn không còn ai dùng). Đổi tên một cột vì thế cần vài lần phát hành.",
          ],
          list: [
            "An toàn trong một bước: thêm bảng, thêm cột cho phép NULL hoặc có default hằng số, thêm index kiểu online.",
            "Không an toàn trong một bước: đổi tên, xóa, đổi kiểu, thêm `NOT NULL` không có default.",
          ],
        },
        {
          h: "Bảng lớn trên SQL Server",
          list: [
            "`CREATE INDEX` thường khóa ghi suốt lúc chạy. `WITH (ONLINE = ON)` thì không, nhưng chỉ có ở một số edition (Enterprise, Azure SQL). Kiểm tra edition của production trước khi viết.",
            "Thêm cột `NOT NULL` với default hằng số chạy gần như tức thì từ SQL Server 2012 bản Enterprise, vì giá trị chỉ lưu trong metadata. Edition khác có thể phải ghi lại cả bảng.",
            "`UPDATE` 60 triệu dòng trong một lệnh giữ khóa hàng loạt và làm phình transaction log. Chia lô vài nghìn dòng.",
            "`ALTER TABLE` nào cũng cần khóa schema trong chốc lát. Có một truy vấn dài đang chạy thì nó phải chờ, và mọi truy vấn khác xếp hàng sau nó. Đặt `SET LOCK_TIMEOUT` rồi thử lại lúc vắng.",
          ],
          p: ["Trong T-SQL, thêm cột rồi dùng cột đó ngay trong **cùng một batch** sẽ lỗi `Invalid column name`, vì cả batch được biên dịch trước khi chạy. Ngăn bằng `GO`, hoặc bọc câu sau trong `EXEC`."],
        },
        {
          h: "Khi migration hỏng giữa chừng",
          p: [
            "SQL Server và PostgreSQL cho phép đặt DDL trong transaction, nên một migration lỗi được rollback trọn vẹn. EF Core 10 bọc **mỗi migration một transaction**; riêng EF Core 9 bọc mọi migration đang chờ vào một transaction.",
            "Ngoại lệ là những lệnh chạy với `suppressTransaction: true`, ví dụ tạo index dạng resumable. Chúng không được rollback, nên để mỗi lệnh như vậy trong một migration riêng và viết cho chạy lại được.",
          ],
        },
      ],
      fix: {
        title: "App không migrate, pipeline làm việc đó",
        lang: "bash",
        code: `# CI: đóng gói migration cùng commit với image
dotnet ef migrations bundle --self-contained --target-runtime linux-x64 -o artifacts/efbundle

# Deploy: chạy một lần, bằng tài khoản có quyền DDL, thành công mới đi tiếp
./efbundle --connection "$MIGRATION_CONNECTION"
kubectl set image deployment/api api=registry.local/api:2.4.0
kubectl rollout status deployment/api --timeout=10m

# Program.cs chỉ còn thế này
#   if (app.Environment.IsDevelopment()) await db.Database.MigrateAsync();`,
        why: ["`efbundle` thoát với mã khác 0 khi lỗi, nên pipeline dừng trước khi thay pod. Bản cũ vẫn chạy với schema cũ, khách không bị ảnh hưởng."],
      },
      mistakes: [
        { wrong: "Nâng lên EF Core 10 rồi giữ `Migrate()` trong `Program.cs`, vì đã có khóa.", right: "Khóa chỉ chặn chạy trùng. Pod vẫn chờ migration dài, app vẫn cần quyền DDL, bản cũ vẫn hỏng nếu schema không tương thích." },
        { wrong: "Chuẩn bị sẵn `Down()` làm kế hoạch rollback.", right: "`Down()` của lệnh thêm cột là xóa cột, tức là mất dữ liệu vừa ghi. Với expand/contract, rollback chỉ là deploy lại code cũ, schema để nguyên." },
      ],
      followUp: "Tùy lệnh nào hỏng. Với EF Core 10 trên SQL Server, mỗi migration nằm trong một transaction, nên migration hỏng được rollback và các migration trước nó đã ghi vào `__EFMigrationsHistory`. Ngoại lệ là lệnh chạy ngoài transaction, và script do công cụ khác chạy mà không dừng khi gặp lỗi: lúc đó có thể còn lại một nửa. Cách làm: dừng rollout, so `__EFMigrationsHistory` với các đối tượng thật có trong database, rồi **sửa tới** bằng một migration mới hoặc chạy lại phần viết theo kiểu có kiểm tra tồn tại. Chỉ khôi phục từ backup khi dữ liệu đã hỏng, vì cách đó mất mọi giao dịch sau thời điểm backup.",
      sources: [
        { t: "Applying Migrations (EF Core)", u: "https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying" },
        { t: "ALTER TABLE (Transact-SQL)", u: "https://learn.microsoft.com/en-us/sql/t-sql/statements/alter-table-transact-sql?view=sql-server-ver17" },
      ],
      practice: [
        {
          type: "steps",
          title: "Đổi tên cột trong khi vẫn bán hàng",
          minutes: 15,
          brief: [
            "Bảng `Customers` có 60 triệu dòng. Cần đổi cột `Phone` thành `PhoneNumber`. Service chạy 6 pod, rolling update, không có giờ bảo trì.",
            "Lên thứ tự, tính thời gian, rồi xử lý hai tình huống xấu.",
          ],
          steps: [
            {
              kind: "order",
              q: "Sắp xếp các bước sao cho lúc nào cũng có thể quay lại bản code liền trước.",
              items: [
                { t: "Migration: thêm cột `PhoneNumber` cho phép NULL", why: "Code nào ghi vào `PhoneNumber` cũng cần cột này có trước. Bản đang chạy không biết tới nó nên không bị ảnh hưởng." },
                { t: "Deploy bản ghi cả hai cột, vẫn đọc từ `Phone`", why: "Phải ghi đôi trước khi chép dữ liệu cũ, nếu không những khách vừa sửa số trong lúc chép sẽ bị lệch." },
                { t: "Chép dữ liệu cũ sang `PhoneNumber` theo từng lô", why: "Chỉ chép khi dữ liệu mới đã được ghi đôi, và phải xong trước khi có ai đọc cột mới." },
                { t: "Đếm số dòng mà hai cột khác nhau, phải bằng 0", why: "Kiểm tra sau khi chép xong và trước khi chuyển sang đọc cột mới, vì sau đó sai là khách thấy ngay." },
                { t: "Deploy bản đọc từ `PhoneNumber`, vẫn ghi cả hai cột", why: "Còn ghi đôi thì phát hiện lỗi vẫn quay lại bản trước được, vì `Phone` vẫn đúng." },
                { t: "Deploy bản không còn đụng tới `Phone`", why: "Chỉ bỏ ghi đôi khi việc đọc cột mới đã chạy ổn. Phải xong trên mọi pod trước khi xóa cột." },
                { t: "Migration: xóa cột `Phone`", why: "Đây là bước duy nhất không quay lại được, nên nằm cuối cùng." },
              ],
              why: "Bốn lần thay đổi code và schema xen kẽ, mỗi lần đều tương thích với bản liền trước. Đổi tên trong một bước thì gọn hơn trên giấy, nhưng 6 pod cũ sẽ lỗi ngay lập tức.",
            },
            {
              kind: "number",
              q: "Mỗi lô chép 5.000 dòng, chạy 0,4 giây, nghỉ 0,1 giây giữa hai lô để nhường tài nguyên. Chép xong 60 triệu dòng mất bao lâu?",
              unit: "phút",
              answer: 100,
              tolerance: 1,
              why: "60.000.000 / 5.000 = 12.000 lô. Mỗi lô 0,5 giây, tổng 6.000 giây = 100 phút.",
              traps: [
                { value: 80, why: "Bạn quên khoảng nghỉ. 12.000 × 0,4 = 4.800 giây = 80 phút, còn thiếu 1.200 giây nghỉ." },
                { value: 6000, why: "Đó là số giây. Đổi ra phút." },
              ],
            },
            {
              kind: "one",
              q: "Bundle của EF Core 10 có ba migration đang chờ: A, B, C. A xong. B gồm ba lệnh trong transaction và hỏng ở lệnh thứ hai. Database đang ở đâu?",
              options: [
                { t: "Có A, không có gì của B, C chưa chạy", ok: true, why: "EF Core 10 bọc mỗi migration một transaction. B rollback cả ba lệnh, bundle dừng nên C không chạy." },
                { t: "Có A và lệnh đầu tiên của B, C chưa chạy", why: "Chỉ đúng khi B chạy với `suppressTransaction: true`, hoặc trên MySQL, nơi mỗi lệnh DDL tự commit." },
                { t: "Không có gì, cả ba được rollback về ban đầu", why: "Đó là hành vi của EF Core 9, bản duy nhất gộp mọi migration đang chờ vào một transaction." },
                { t: "Có A và C, còn B được đánh dấu để chạy lại sau", why: "EF chạy theo thứ tự và dừng ở lỗi đầu tiên, không nhảy qua migration hỏng." },
              ],
            },
            {
              kind: "one",
              q: "Một giờ sau khi deploy bản đọc từ `PhoneNumber`, phát hiện nó cắt mất số 0 ở đầu khi hiển thị. Làm gì trước?",
              options: [
                { t: "Deploy lại bản trước, schema để nguyên", ok: true, why: "Bản đang chạy vẫn ghi cả hai cột nên `Phone` còn đúng. Quay lại code mất vài phút và không mất dữ liệu." },
                { t: "Chạy `Down()` để bỏ cột `PhoneNumber` rồi deploy lại bản trước", why: "Bản trước vẫn ghi vào `PhoneNumber`. Xóa cột là làm nó hỏng ngay." },
                { t: "Khôi phục database từ bản backup trước khi deploy", why: "Mất mọi đơn hàng trong một giờ qua để sửa một lỗi hiển thị." },
                { t: "Viết bản sửa gấp và deploy tiếp, để khỏi phải quay lại", why: "Bản sửa gấp có thể sai tiếp. Quay lại trước để khách hết bị ảnh hưởng, rồi sửa bình tĩnh." },
              ],
            },
          ],
          debrief: "Cả quy trình chỉ có một bước không quay lại được, và nó nằm cuối, khi không còn ai dùng cột cũ. Khi thiết kế một thay đổi schema, hãy tìm bước không quay lại được trước, rồi đẩy nó ra xa nhất có thể.",
        },
        {
          type: "text",
          title: "Script mở rộng cho bảng 60 triệu dòng",
          minutes: 20,
          lang: "sql",
          brief: [
            "Viết script T-SQL cho bước mở rộng trên SQL Server (bản Enterprise), bảng `dbo.Customers(Id INT PRIMARY KEY, Phone NVARCHAR(20) NULL, …)`:",
            "- Thêm cột `PhoneNumber NVARCHAR(20)`.",
            "- Chép dữ liệu từ `Phone` sang theo lô, không quá 10.000 dòng mỗi lô. Khoảng 3 triệu khách có `Phone` là NULL.",
            "- Tạo index `IX_Customers_PhoneNumber` mà không khóa ghi.",
            "- Chạy lại script lần hai, hoặc sau khi hỏng giữa chừng, không được lỗi.",
            "- Bản code cũ vẫn chạy bình thường trong và sau khi script chạy.",
            "App đã ghi vào cả hai cột từ trước khi phần chép dữ liệu chạy, bạn không cần lo phần đó.",
          ],
          starter: `EXEC sp_rename 'dbo.Customers.Phone', 'PhoneNumber', 'COLUMN';

UPDATE dbo.Customers SET PhoneNumber = Phone;

CREATE INDEX IX_Customers_PhoneNumber ON dbo.Customers(PhoneNumber);
`,
          rules: [
            {
              name: "Chỉ thêm, không đổi tên hay xóa", why: "Pod bản cũ vẫn đang đọc và ghi cột Phone.",
              test: (s) => { const t = tsql(s); const m = t.match(/sp_rename|DROP\s+COLUMN|ALTER\s+COLUMN|DROP\s+TABLE|TRUNCATE/i); return m ? `Còn lệnh phá bản cũ: ${m[0]}` : true; },
            },
            {
              name: "Thêm cột PhoneNumber mà không bắt buộc có giá trị", why: "INSERT của bản cũ không nhắc tới PhoneNumber. NOT NULL không có default là bản cũ không thêm khách được nữa.",
              test: (s) => {
                const m = tsql(s).replace(/\s+/g, " ").match(/ADD\s+\[?PhoneNumber\]?\s+N?VARCHAR\s*\(\s*\d+\s*\)([^;]*?)(?=;|\bEND\b|\bGO\b|\bUPDATE\b|\bCREATE\b|'|$)/i);
                if (!m) return "Chưa thấy lệnh ALTER TABLE … ADD PhoneNumber NVARCHAR(20).";
                return /NOT\s+NULL/i.test(m[1]) && !/DEFAULT/i.test(m[1]) ? "Cột mới đang là NOT NULL không có default." : true;
              },
            },
            {
              name: "Cột mới được dùng ở một batch khác", why: "SQL Server biên dịch cả batch trước khi chạy. Lúc đó PhoneNumber chưa tồn tại, nên batch lỗi mà chưa làm gì cả.",
              test: (s) => {
                for (const b of batches(s)) {
                  const bare = b.replace(/N?'(?:[^']|'')*'/g, "''");
                  if (/ADD\s+\[?PhoneNumber/i.test(bare) && /PhoneNumber/i.test(bare.replace(/ADD\s+\[?PhoneNumber\]?/i, ""))) return "Lệnh dùng PhoneNumber đang nằm chung batch với lệnh thêm cột. Ngăn bằng GO, hoặc bọc trong EXEC('…').";
                }
                return true;
              },
            },
            {
              name: "Chép theo lô nhỏ", why: "Một UPDATE cho 60 triệu dòng giữ khóa rất lâu và làm phình transaction log.",
              test: (s) => {
                const t = tsql(s).replace(/\s+/g, " ");
                if (!/\bUPDATE\b/i.test(t)) return "Chưa có phần chép dữ liệu.";
                if (!/\bWHILE\b/i.test(t) && !/\bGOTO\b/i.test(t)) return "Chưa có vòng lặp, cả bảng đang được cập nhật trong một lệnh.";
                const top = t.match(/TOP\s*\(?\s*(@\w+|\d+)/i);
                if (!top) return /\bId\]?\s*(>|BETWEEN)/i.test(t) ? true : "Mỗi lượt cần giới hạn số dòng, ví dụ UPDATE TOP (5000).";
                const n = top[1].startsWith("@") ? Number(t.match(new RegExp(`${top[1]}\\s+(?:AS\\s+)?INT\\s*=\\s*(\\d+)`, "i"))?.[1] ?? t.match(new RegExp(`SET\\s+${top[1]}\\s*=\\s*(\\d+)`, "i"))?.[1]) : Number(top[1]);
                if (!n) return `Không thấy giá trị của ${top[1]}.`;
                return n <= 10000 ? true : `Lô ${n} dòng, vượt quá 10.000.`;
              },
            },
            {
              name: "Vòng lặp chắc chắn kết thúc", why: "3 triệu khách có Phone là NULL. Chỉ lọc PhoneNumber IS NULL thì những dòng này được cập nhật mãi mà vẫn NULL.",
              test: (s) => {
                const t = tsql(s).replace(/\s+/g, " ").replace(/[[\]]/g, "");
                if (/\bId\s*(>|BETWEEN)/i.test(t) || /\bPhone\s+IS\s+NOT\s+NULL/i.test(t) || /PhoneNumber\s*(<>|!=)\s*(\w+\.)?Phone\b/i.test(t) || /EXISTS\s*\(\s*SELECT[^)]*(EXCEPT|INTERSECT)/i.test(t)) return /\bUPDATE\b/i.test(t) ? true : "Chưa có phần chép dữ liệu.";
                return "Điều kiện lọc chưa loại những dòng có Phone là NULL.";
              },
            },
            {
              name: "Tạo index không khóa ghi", why: "CREATE INDEX mặc định chặn mọi INSERT, UPDATE trên bảng cho tới khi xong.",
              test: (s) => {
                const m = tsql(s).replace(/\s+/g, " ").match(/CREATE\s+(?:NONCLUSTERED\s+)?INDEX\s+\[?IX_Customers_PhoneNumber\]?([\s\S]*)/i);
                if (!m) return "Chưa thấy lệnh tạo IX_Customers_PhoneNumber.";
                return /ONLINE\s*=\s*ON/i.test(m[1]) ? true : "Thiếu WITH (ONLINE = ON).";
              },
            },
            {
              name: "Chạy lại lần hai không lỗi", why: "Script có thể hỏng ở phút thứ 90. Người trực phải chạy lại được mà không cần sửa tay.",
              test: (s) => {
                const t = tsql(s).replace(/\s+/g, " "), history = /__EFMigrationsHistory/i.test(t);
                const add = t.search(/ADD\s+\[?PhoneNumber/i), ix = t.search(/CREATE\s+(?:NONCLUSTERED\s+)?INDEX/i);
                if (add >= 0 && !history && !/COL_LENGTH\s*\(|sys\.columns|INFORMATION_SCHEMA\.COLUMNS/i.test(t.slice(0, add)) && !/BEGIN\s+TRY/i.test(t.slice(0, add))) return "Lệnh thêm cột chưa kiểm tra cột đã có hay chưa, ví dụ IF COL_LENGTH(…) IS NULL.";
                if (ix >= 0 && !history && !/sys\.indexes|INDEXPROPERTY|INDEX_COL/i.test(t.slice(0, ix))) return "Lệnh tạo index chưa kiểm tra index đã có hay chưa, ví dụ qua sys.indexes.";
                return add < 0 ? "Chưa thấy lệnh thêm cột." : true;
              },
            },
          ],
          solution: `SET LOCK_TIMEOUT 5000;   -- không chờ mãi sau một truy vấn dài

IF COL_LENGTH('dbo.Customers', 'PhoneNumber') IS NULL
    ALTER TABLE dbo.Customers ADD PhoneNumber NVARCHAR(20) NULL;
GO

-- Chạy lại thì tự làm tiếp từ những dòng chưa chép
DECLARE @batch INT = 5000, @rows INT = 1;
WHILE @rows > 0
BEGIN
    UPDATE TOP (@batch) dbo.Customers
    SET PhoneNumber = Phone
    WHERE PhoneNumber IS NULL AND Phone IS NOT NULL;

    SET @rows = @@ROWCOUNT;
    WAITFOR DELAY '00:00:00.100';   -- nhường tài nguyên cho khách
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Customers_PhoneNumber' AND object_id = OBJECT_ID('dbo.Customers'))
    CREATE INDEX IX_Customers_PhoneNumber ON dbo.Customers(PhoneNumber) WITH (ONLINE = ON);
GO
`,
          hints: ["Bốn việc, ngăn nhau bằng `GO`. Với vòng lặp, hãy tự chạy thầm trường hợp chỉ còn lại những dòng có `Phone` là NULL: `@@ROWCOUNT` có về 0 không?"],
          debrief: "`UPDATE TOP` lọc theo `PhoneNumber IS NULL` phải quét lại từ đầu bảng ở mỗi lô, nên các lô cuối chậm dần. Với bảng rất lớn, hãy đi theo khoảng `Id` (`WHERE Id > @last AND Id <= @last + 5000`) và ghi `@last` ra một bảng tiến độ. Bộ kiểm tra ở đây chỉ đọc chữ, chưa chạy script trên SQL Server; hãy thử trên bản sao dữ liệu trước khi dùng thật.",
        },
      ],
      recall: [
        {
          q: "Bản mới thêm cột `Status NVARCHAR(10) NOT NULL` không có default. Migration chạy xong trước rollout. Trong lúc rollout, ai gặp lỗi?",
          options: [
            { t: "Pod bản cũ, khi thêm dòng mới", ok: true, why: "INSERT của bản cũ không nhắc tới `Status` nên vi phạm NOT NULL. Đọc thì vẫn bình thường." },
            { t: "Pod bản mới, vì dữ liệu cũ chưa có giá trị cho `Status`", why: "Nếu bảng có sẵn dữ liệu thì chính lệnh ALTER đã lỗi. Khi đã qua được, bản mới luôn ghi `Status`." },
            { t: "Không ai, vì migration đã chạy xong trước khi thay pod", why: "Chạy trước là đúng, nhưng schema mới vẫn phải tương thích với code cũ đang phục vụ." },
            { t: "Cả hai bản, khi đọc các dòng cũ", why: "Đọc thêm một cột lạ không làm EF lỗi, vì EF chỉ lấy những cột nó biết." },
          ],
        },
        {
          q: "Vì sao chạy migration trong initContainer của Deployment không giải quyết được vấn đề gốc?",
          options: [
            { t: "initContainer chạy cho từng pod, nên vẫn nhiều tiến trình cùng migrate", ok: true, why: "Mỗi pod mới, kể cả khi scale thêm lúc nửa đêm, lại chạy migration một lần nữa." },
            { t: "initContainer không kết nối được database vì mạng chưa sẵn sàng", why: "initContainer dùng chung mạng của pod và kết nối ra ngoài bình thường." },
            { t: "initContainer bị liveness probe giết sau vài phút", why: "Probe của container chính chưa chạy khi initContainer chưa xong. Đây lại là điểm initContainer tốt hơn `Migrate()` trong app." },
            { t: "initContainer chỉ chạy được shell script, không chạy được bundle", why: "initContainer là container bình thường, chạy được bất cứ gì trong image của nó." },
          ],
        },
      ],
    },
  },

  project: {
    id: "p-middle-devops",
    title: "Đưa service đặt bàn lên production",
    goal: "Từ một repo chạy được trên máy dev, tự viết Dockerfile, manifest Kubernetes và kế hoạch phát hành có đổi schema, sao cho deploy giữa giờ cao điểm mà khách không nhận ra.",
    master: ["M4", "M5"],
    minutes: 115,
    brief: [
      "`Booking` là service đặt bàn của một chuỗi nhà hàng: ASP.NET Core trên .NET 10, SQL Server, 4 pod. Bản 1.4.0 đổi tên một cột và là bản đầu tiên bạn tự chịu trách nhiệm.",
      "Ba phần: đóng gói, triển khai, phát hành. Không có code mẫu để sửa ở hai phần đầu.",
    ],
    parts: [
      {
        type: "text",
        title: "Dockerfile",
        minutes: 30,
        lang: "dockerfile",
        brief: [
          "Build context là gốc repo, gồm: `nuget.config`, `Directory.Packages.props`, `src/Booking.Api/Booking.Api.csproj` (tham chiếu `src/Booking.Data/Booking.Data.csproj`), `tests/`, `docs/`.",
          "- `nuget.config` trỏ tới một kho gói nội bộ và đọc mật khẩu từ biến môi trường `NUGET_TOKEN`. Token được đưa vào lúc build dưới dạng BuildKit secret có id `nuget_token`. Token không được nằm trong image hay lịch sử của nó.",
          "- API chỉ trả JSON, giờ lưu UTC, không dùng culture. Đội bảo mật muốn image ít thành phần nhất có thể và chạy non-root bằng UID dạng số hoặc image non-root sẵn.",
          "- Sửa code không được làm restore lại. App phải nhận được SIGTERM.",
        ],
        starter: `# syntax=docker/dockerfile:1
`,
        rules: [
          { name: "Build bằng sdk, chạy bằng aspnet", why: "SDK và source không được đi theo lên production.", test: twoStages },
          { name: "Image ghi rõ .NET 10", why: "Hai lần build cùng một commit phải cho cùng một phiên bản .NET.", test: pinned },
          { name: "Sửa code không làm restore lại", why: "Trước restore cần đủ các file quyết định danh sách gói, gồm cả nuget.config.", test: restoreCached(["src/Booking.Api/Booking.Api.csproj", "src/Booking.Data/Booking.Data.csproj"], ["Directory.Packages.props", "nuget.config"]) },
          {
            name: "Token NuGet không nằm lại trong image", why: "ARG và ENV đều đọc lại được bằng docker history. BuildKit secret chỉ tồn tại trong lúc lệnh RUN đó chạy.",
            test: (src) => {
              const all = docker(src).flatMap((s) => s.list), leak = all.find((i) => (i.op === "ARG" || i.op === "ENV") && /token|password|secret/i.test(i.args)) ?? (/^\s*ARG\s+\w*(token|password|secret)/im.test(src) ? { op: "ARG" } : null);
              if (leak) return `Token đang đi qua ${leak.op}.`;
              const restore = all.find((i) => runs(i, /dotnet\s+restore/));
              if (!restore) return "Chưa có lệnh dotnet restore.";
              if (!/--mount=\S*type=secret/.test(restore.args)) return "Lệnh restore chưa gắn secret bằng --mount=type=secret,id=nuget_token.";
              if (!/id=nuget_token/.test(restore.args)) return "Secret phải có id là nuget_token.";
              return /env=NUGET_TOKEN|NUGET_TOKEN\s*=/.test(restore.args) ? true : "Secret đã được gắn nhưng chưa đưa vào biến NUGET_TOKEN cho dotnet restore.";
            },
          },
          { name: "Chép code rồi mới publish", why: "Source phải có trong stage build trước khi publish.", test: publishAfterCode },
          { name: "Stage chạy chỉ lấy kết quả publish", why: "Đường dẫn của COPY --from phải trùng nơi publish ghi ra.", test: takesOutput },
          {
            name: "Image chạy thật tối giản và non-root", why: "Chiseled hoặc alpine đều được chấp nhận. Service này không cần ICU và tzdata nên bản nhỏ nhất là đủ.",
            test: (src) => { const last = docker(src).at(-1); return !last ? "Chưa có stage nào." : /chiseled|alpine|distroless/.test(last.base) ? nonRoot(src) : `${last.base} còn đủ shell và trình quản lý gói.`; },
          },
          { name: "App là process chính", why: "Dạng chuỗi cần shell, thứ mà image chiseled không có.", test: execEntry("Booking.Api.dll") },
        ],
        solution: `# syntax=docker/dockerfile:1
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY nuget.config Directory.Packages.props ./
COPY src/Booking.Data/Booking.Data.csproj src/Booking.Data/
COPY src/Booking.Api/Booking.Api.csproj src/Booking.Api/
RUN --mount=type=secret,id=nuget_token \\
    NUGET_TOKEN=$(cat /run/secrets/nuget_token) \\
    dotnet restore src/Booking.Api/Booking.Api.csproj

COPY src/ src/
RUN dotnet publish src/Booking.Api/Booking.Api.csproj -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
ENTRYPOINT ["dotnet", "Booking.Api.dll"]
`,
        hints: ["Lệnh build tương ứng là `docker build --secret id=nuget_token,env=NUGET_TOKEN .`. Trong `RUN`, secret mặc định nằm ở `/run/secrets/<id>`."],
        debrief: "`USER $APP_UID` là thừa trên image chiseled nhưng nên giữ: người đọc thấy ngay ý định, và ngày nào đổi base image thì app vẫn không quay về root. Bộ kiểm tra chỉ đọc Dockerfile. Hãy build thật một lần rồi chạy `docker image inspect` và `docker history` để tự xác nhận user và token.",
      },
      {
        type: "text",
        title: "Manifest Kubernetes",
        minutes: 45,
        lang: "yaml",
        brief: [
          "Viết một file gồm Deployment `booking`, Service `booking`, và Job chạy migration. Cho sẵn:",
          "- Image app `registry.local/booking:1.4.0` (Dockerfile ở phần trước). Image `registry.local/booking-migrate:1.4.0` chứa `efbundle`, chạy một lần rồi thoát.",
          "- App có `/health/live` và `/health/ready`. `ShutdownTimeout` là 20 giây. Ingress cần 6 giây để gỡ pod. Code không tự chờ.",
          "- 4 pod, không lúc nào được thiếu. Bình thường mỗi pod dùng 200 MB RAM, cao nhất 350 MB.",
          "- Chuỗi kết nối nằm trong hai Secret: `booking-db` (chỉ đọc, ghi) cho app và `booking-db-migrate` (có quyền DDL) cho Job. Cả hai dùng khóa `connection`. App đọc từ biến `ConnectionStrings__Default`, `efbundle` đọc biến `MIGRATION_CONNECTION`.",
          "- Các service khác gọi `http://booking` ở cổng 80.",
        ],
        starter: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: booking
spec:
  replicas: 4
`,
        rules: [
          { name: "Cổng khớp nhau từ Service vào tới app", why: "App giữ cổng mặc định của image .NET 10. Hai probe và targetPort phải trỏ vào đó.", test: portRule },
          { name: "Service tìm thấy pod", why: "Service và Deployment chọn pod bằng label.", test: labelsMatch },
          { name: "Hai probe hỏi hai câu khác nhau", why: "Liveness không được phụ thuộc database.", test: probePaths("/health/live", "/health/ready") },
          { name: "Không root, không leo thang quyền", why: "Cluster production từ chối pod không đạt hai điều kiện này.", test: secured },
          { name: "Tắt êm trong thời hạn", why: "Tính tổng: thời gian gỡ pod, thời gian app tắt, và phần dư.", test: graceful({ shutdown: 20, minPreStop: 6 }) },
          { name: "Không thiếu pod trong lúc thay", why: "Với 4 pod, mặc định 25% cho phép thiếu một pod.", test: rollout(4) },
          {
            name: "Có mức RAM yêu cầu và giới hạn hợp lý", why: "Không có requests thì scheduler dồn pod vào node đã đầy. Limit thấp hơn mức dùng cao nhất là pod bị OOMKilled giờ cao điểm.",
            test: k8s(({ c }) => {
              const mb = (v) => { const m = String(v ?? "").match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|K|M|G)?$/i); return m ? m[1] * ({ ki: 1 / 1024, k: 1 / 1000, mi: 1, m: 1, gi: 1024, g: 1000 }[(m[2] ?? "").toLowerCase()] ?? 1 / 1048576) : NaN; };
              const req = mb(c.resources?.requests?.memory), lim = mb(c.resources?.limits?.memory);
              if (!(req > 0)) return "Thiếu resources.requests.memory.";
              if (!(lim > 0)) return "Thiếu resources.limits.memory.";
              if (req < 200) return `requests ${c.resources.requests.memory} thấp hơn mức dùng bình thường 200 MB.`;
              return lim > 350 ? true : `limits ${c.resources.limits.memory} không đủ cho lúc cao nhất 350 MB.`;
            }),
          },
          {
            name: "Job chạy migration đúng một lần", why: "Job cần restartPolicy là Never hoặc OnFailure, dùng image migrate, và không được nằm trong initContainers của Deployment.",
            test: k8s(({ kind, pod }) => {
              const job = kind("Job")[0], j = job?.spec?.template?.spec;
              if ((pod.initContainers ?? []).some((x) => /migrate/.test(x.image ?? ""))) return "Migration đang nằm trong initContainers, nên chạy lại cho từng pod.";
              if (!j) return "Chưa có Job.";
              if (!/booking-migrate:1\.4\.0$/.test(j.containers?.[0]?.image ?? "")) return "Job phải dùng image registry.local/booking-migrate:1.4.0.";
              if (!["Never", "OnFailure"].includes(j.restartPolicy)) return "Job cần restartPolicy: Never hoặc OnFailure.";
              return Number(job.spec.parallelism ?? 1) === 1 ? true : "Job đang chạy nhiều pod song song.";
            }),
          },
          {
            name: "Mật khẩu lấy từ Secret, mỗi bên một tài khoản", why: "App không cần quyền đổi schema. Chuỗi kết nối viết thẳng vào manifest là nằm luôn trong git.",
            test: k8s(({ c, kind }) => {
              const from = (x, name) => (x?.env ?? []).find((e) => e.name === name)?.valueFrom?.secretKeyRef;
              const a = from(c, "ConnectionStrings__Default"), m = from(kind("Job")[0]?.spec?.template?.spec?.containers?.[0], "MIGRATION_CONNECTION");
              if (a?.name !== "booking-db" || a?.key !== "connection") return "App phải lấy ConnectionStrings__Default từ secretKeyRef booking-db, khóa connection.";
              return m?.name === "booking-db-migrate" && m?.key === "connection" ? true : "Job phải lấy MIGRATION_CONNECTION từ secretKeyRef booking-db-migrate, khóa connection.";
            }),
          },
        ],
        solution: `apiVersion: batch/v1
kind: Job
metadata:
  name: booking-migrate-1-4-0      # tên theo phiên bản: mỗi bản phát hành một Job
spec:
  backoffLimit: 1
  ttlSecondsAfterFinished: 86400
  template:
    spec:
      restartPolicy: Never
      securityContext:
        runAsNonRoot: true
      containers:
        - name: migrate
          image: registry.local/booking-migrate:1.4.0
          env:
            - name: MIGRATION_CONNECTION
              valueFrom:
                secretKeyRef: { name: booking-db-migrate, key: connection }
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: booking
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  selector:
    matchLabels: { app: booking }
  template:
    metadata:
      labels: { app: booking }
    spec:
      terminationGracePeriodSeconds: 40      # 10 preStop + 20 tắt + 10 dư
      securityContext:
        runAsNonRoot: true
      containers:
        - name: booking
          image: registry.local/booking:1.4.0
          ports:
            - { name: http, containerPort: 8080 }
          env:
            - name: ConnectionStrings__Default
              valueFrom:
                secretKeyRef: { name: booking-db, key: connection }
          readinessProbe:
            httpGet: { path: /health/ready, port: http }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /health/live, port: http }
            periodSeconds: 10
          lifecycle:
            preStop:
              sleep: { seconds: 10 }
          securityContext:
            allowPrivilegeEscalation: false
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits: { memory: 512Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: booking
spec:
  selector: { app: booking }
  ports:
    - port: 80
      targetPort: http
`,
        hints: ["Viết khung ba tài liệu ngăn bằng `---` trước, rồi đi theo từng dòng của đề. Phần tắt êm: 6 giây gỡ pod, 20 giây tắt, cộng thêm phần dư."],
        debrief: "`kubectl apply` cả file một lúc thì Job và Deployment chạy song song. Pipeline phải tách: apply Job, `kubectl wait --for=condition=complete`, rồi mới apply Deployment. Lời giải không đặt giới hạn CPU: giới hạn CPU làm app .NET bị hãm lúc khởi động và lúc GC, còn `requests` đã đủ để chia phần. Đây là lựa chọn có người đồng ý có người không, hãy theo quy định của cluster bạn dùng.",
      },
      {
        type: "steps",
        title: "Kế hoạch phát hành",
        minutes: 40,
        brief: [
          "Bản 1.4.0 đổi cột `Tables.Seat` thành `Capacity`. Bảng `Bookings` có 45 triệu dòng và cần thêm index. Đồng nghiệp nhờ AI viết migration dưới đây.",
          "Review migration, xếp thứ tự phát hành, rồi quyết định khi có sự cố.",
        ],
        code: {
          lang: "csharp",
          text: cs`protected override void Up(MigrationBuilder mb)
{
    mb.RenameColumn(name: "Seat", table: "Tables", newName: "Capacity");

    mb.AddColumn<string>(name: "Channel", table: "Bookings", type: "nvarchar(20)", nullable: false);
    mb.AddColumn<string>(name: "Note", table: "Bookings", type: "nvarchar(200)", nullable: true);

    mb.Sql("UPDATE Bookings SET Channel = 'web'");

    mb.CreateIndex(name: "IX_Bookings_ArriveAt", table: "Bookings", column: "ArriveAt");

    mb.CreateTable(name: "BookingAudit", columns: t => new
    {
        Id = t.Column<long>(nullable: false).Annotation("SqlServer:Identity", "1, 1"),
        BookingId = t.Column<int>(nullable: false),
        At = t.Column<DateTime>(nullable: false)
    });
}`,
        },
        steps: [
          {
            kind: "lines",
            q: "Đánh dấu các dòng gây lỗi hoặc gây nghẽn khi chạy lúc 4 pod bản cũ đang phục vụ. Có bốn dòng.",
            lines: [
              { at: "mb.RenameColumn", label: "Đổi tên cột trong một bước", why: "Pod cũ vẫn `SELECT Seat` nên lỗi ngay khi migration xong. Cần thêm cột mới, ghi đôi, chép dữ liệu, rồi mới xóa cột cũ ở bản sau." },
              { at: "\"Channel\"", label: "Cột NOT NULL không có default", why: "Bảng có sẵn dữ liệu nên lệnh này lỗi. Và kể cả khi qua được, INSERT của bản cũ không có `Channel` cũng sẽ lỗi. Thêm `defaultValue: \"web\"` là đủ, và lệnh UPDATE phía dưới thành thừa." },
              { at: "UPDATE Bookings", label: "Cập nhật 45 triệu dòng trong một lệnh", why: "Giữ khóa trên cả bảng nhiều phút, khách không đặt được bàn. Dùng default hằng số, hoặc chép theo lô ngoài migration." },
              { at: "mb.CreateIndex", label: "Tạo index kiểu khóa ghi", why: "Mặc định chặn INSERT và UPDATE cho tới khi xong. Trên SQL Server thêm `.Annotation(\"SqlServer:Online\", true)` nếu edition hỗ trợ." },
            ],
            decoys: [
              { at: "\"Note\"", why: "Cột cho phép NULL. Bản cũ không biết tới nó và vẫn chạy bình thường." },
              { at: "mb.CreateTable", why: "Bảng mới chưa ai dùng, tạo tức thì và không ảnh hưởng bản cũ." },
              { at: "BookingId = ", why: "Cột bắt buộc trong bảng **mới** thì không sao, vì chưa có dòng nào và chưa có code cũ nào ghi vào." },
            ],
            maxWrong: 0,
          },
          {
            kind: "order",
            q: "Migration đã được viết lại theo kiểu chỉ thêm. Sắp xếp các bước phát hành bản 1.4.0.",
            items: [
              { t: "CI build image app và image migrate từ cùng một commit", why: "Hai thứ phải cùng phiên bản, và phải có trước thì mới thử hay chạy được." },
              { t: "Chạy migration và app trên staging với bản sao dữ liệu cỡ production, ghi lại thời gian", why: "Cần image từ CI, và phải biết migration mất bao lâu trước khi đụng tới production." },
              { t: "Chạy Job migration trên production, chờ báo hoàn thành", why: "Code mới cần cột mới. Job hỏng thì dừng ở đây, bản cũ vẫn phục vụ." },
              { t: "Thay một pod bằng bản mới, so tỷ lệ lỗi và độ trễ với bản cũ", why: "Schema đã sẵn sàng thì mới thay pod. Thử một pod trước để lỗi chỉ chạm một phần khách." },
              { t: "Thay các pod còn lại", why: "Chỉ làm khi pod đầu tiên đã cho số liệu tốt." },
              { t: "Bản phát hành sau, khi không còn pod nào đọc cột cũ: xóa `Seat`", why: "Bước này không quay lại được, nên nằm ở một lần phát hành riêng sau khi mọi thứ đã ổn định." },
            ],
            why: "Mỗi bước là một cửa kiểm tra, hỏng ở đâu thì dừng ở đó và bản cũ vẫn chạy.",
          },
          {
            kind: "one",
            q: "Sau khi thay pod đầu tiên: bản cũ 0,1% lỗi, bản mới 2,3% lỗi, độ trễ như nhau. Log bản mới có `SqlException: Invalid column name 'Capacity'` ở đúng một endpoint báo cáo. Bạn làm gì?",
            options: [
              { t: "Dừng rollout, đưa pod đó về bản cũ, rồi tìm nguyên nhân", ok: true, why: "Endpoint báo cáo dùng một kết nối hoặc view chưa có cột mới. Bản cũ vẫn chạy tốt với schema hiện tại, nên quay lại không tốn gì." },
              { t: "Tiếp tục rollout, vì 2,3% vẫn dưới ngưỡng cảnh báo 5%", why: "Đây là lỗi chắc chắn xảy ra ở một chức năng, không phải nhiễu. Thay hết pod là toàn bộ báo cáo hỏng." },
              { t: "Chạy `efbundle` lùi về migration trước rồi deploy lại bản cũ", why: "Lùi migration là xóa cột vừa thêm, mất dữ liệu bản mới đã ghi, trong khi bản cũ không hề cần việc đó." },
              { t: "Thêm cột `Capacity` bằng tay vào database báo cáo cho nhanh", why: "Có thể đúng nguyên nhân, nhưng sửa tay trên production khi khách đang lỗi là chồng thêm rủi ro. Quay lại trước đã." },
            ],
          },
          {
            kind: "number",
            q: "Mỗi pod mới cần 25 giây để Ready. Mỗi pod cũ cần 30 giây để tắt hẳn. `maxSurge: 1`, `maxUnavailable: 0`, 4 pod. Kubernetes bắt đầu tạo pod mới kế tiếp ngay khi pod mới trước đó Ready và pod cũ tương ứng bắt đầu tắt. Từ lúc bắt đầu tới khi pod mới thứ tư Ready mất bao lâu?",
            unit: "giây",
            answer: 100,
            tolerance: 0,
            why: "Bốn pod mới lên lần lượt, mỗi pod 25 giây: 4 × 25 = 100 giây. Pod cũ tắt song song nên không kéo dài khoảng này, chỉ làm lúc kết thúc hẳn muộn thêm 30 giây.",
            traps: [
              { value: 220, why: "Bạn cộng cả thời gian tắt của từng pod cũ. Theo đề, pod mới kế tiếp không phải chờ pod cũ tắt xong." },
              { value: 25, why: "Đó là khi cả bốn pod lên cùng lúc. `maxSurge: 1` chỉ cho dư một pod mỗi lượt." },
              { value: 130, why: "Đó là lúc pod cũ cuối cùng tắt hẳn. Đề hỏi lúc pod mới thứ tư Ready." },
            ],
          },
        ],
        debrief: "Trong 100 giây đó và cả sau đó, hai bản code dùng chung một schema. Mọi luật của expand/contract sinh ra từ một sự thật này. Khi review một migration, hãy tự hỏi: code đang chạy ngay lúc này có sống được với nó không?",
      },
    ],
  },
};
