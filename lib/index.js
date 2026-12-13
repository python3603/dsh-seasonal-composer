/**
 * dsh-seasonal-composer — 宿主入口（零外部依赖、静默安全加载）
 *
 * 全部视觉交互都在客户端产物 `lib/client.js` 中运行。
 * 宿主侧仅注册 Cordis 节点并做一次轻量静态完整性检查，绝不抛错、不声明多余 inject。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PACKAGE_ID = "dsh-seasonal-composer";

function auditClientBundle(log) {
  try {
    const bundle = readFileSync(fileURLToPath(new URL("./client.js", import.meta.url)), "utf8");
    const problems = [];
    if (!bundle.includes(`id: "${PACKAGE_ID}"`) && !bundle.includes(`id:"${PACKAGE_ID}"`)) {
      problems.push("bundle id 不匹配");
    }
    if (!bundle.includes("__ModuleLoader__.load")) {
      problems.push("缺少 __ModuleLoader__.load 包装");
    }
    if (!bundle.includes("return module.exports")) {
      problems.push("缺少 module.exports 返回");
    }
    if (!bundle.includes("conversation.input.right")) {
      problems.push("缺少目标插槽声明");
    }
    if (!/exports\.apply\s*=/.test(bundle)) {
      problems.push("缺少 exports.apply");
    }
    if (problems.length > 0) {
      log(`客户端产物 lib/client.js 静态核对未通过：${problems.join("；")}`);
      return;
    }
    log(`客户端产物 lib/client.js 就绪（${Buffer.byteLength(bundle, "utf8")} 字节，静态核对通过）`);
  } catch (error) {
    log(`客户端产物 lib/client.js 不可读：${String(error)}`);
  }
}

export function apply(ctx) {
  try {
    const candidate = ctx?.logger;
    const sink = typeof candidate === "function" ? candidate(PACKAGE_ID) : candidate;
    const log = (message) => {
      try {
        if (sink && typeof sink.info === "function") sink.info(`[${PACKAGE_ID}] ${message}`);
        else console.info(`[${PACKAGE_ID}] ${message}`);
      } catch {
        /* 静默容错 */
      }
    };
    auditClientBundle(log);
  } catch {
    /* 绝不阻断宿主插件树 */
  }
}

export default { apply };
