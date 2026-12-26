import { JSDOM } from "jsdom";
import { transformSync } from "esbuild";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import assert from "node:assert/strict";
const dom = new JSDOM('<div id="root"></div>', {
  url: "http://localhost/todos",
});
for (const k of [
  "window",
  "document",
  "localStorage",
  "HTMLElement",
  "Node",
  "MutationObserver",
])
  globalThis[k] = dom.window[k];
const { screen, fireEvent, waitFor } = await import("@testing-library/react");
let renders = 0;
console.debug = () => renders++;
let mode, signal;
globalThis.fetch = async (_, o) => {
  signal = o.signal;
  if (mode === "offline") throw TypeError();
  if (mode === "slow")
    return new Promise((_, reject) =>
      o.signal.addEventListener("abort", () => reject(Error())),
    );
  return Response.json(mode, { status: mode === 503 ? 503 : 200 });
};
const code = transformSync(
  readFileSync("main.tsx", "utf8").replace(
    /import ["']\.\/style.css["'];?/,
    "",
  ),
  {
    loader: "tsx",
    define: { "import.meta.env": '{"BASE_URL":"/","DEV":true}' },
  },
).code;
writeFileSync("temp.mjs", code);
try {
  let n = 0;
  async function mount() {
    await import("./temp.mjs?" + n++);
    await screen.findByText("添加");
  }
  const click = (s) => fireEvent.click(screen.getAllByText(s)[0]);
  const see = (s) => screen.findByText(s, {}, { timeout: 6500 });
  const input = (v, i = 0) =>
    fireEvent.change(screen.getAllByRole("textbox")[i], {
      target: { value: v },
    });
  const add = (v) => {
    input(v);
    click("添加");
  };
  await mount();
  renders = 0;
  for (const s of ["a", "ab", "abc"]) input(s);
  console.log("abc list updates", renders);
  add("   ");
  await see("请输入任务内容");
  add("A");
  add("B");
  await see("A");
  await see("B");
  console.log("blank, A+B OK");
  click("编辑");
  input("C", 1);
  assert.equal(screen.getAllByRole("textbox")[0].value, "");
  click("保存");
  await see("C");
  console.log("independent drafts + edit OK");
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
  fireEvent.click(screen.getAllByText("删除")[1]);
  click("归档");
  await see("C");
  assert.equal(window.location.pathname, "/archive");
  click("待办");
  await see("这里还没有任务");
  click("全部");
  console.log("navigation, filter, storage", localStorage.todos);
  async function restart(path = "/todos") {
    document.body.innerHTML = '<div id="root"></div>';
    window.history.replaceState({}, "", path);
    await import("./temp.mjs?" + n++);
  }
  await restart();
  await see("C");
  assert.equal(screen.getAllByRole("checkbox").length, 1);
  assert.ok(screen.getByRole("checkbox").checked);
  for (const s of ["{", '[{"id":1,"text":"X","completed":"false"}]']) {
    localStorage.todos = s;
    await restart();
    await see("这里还没有任务");
    console.log(s, "rejected");
  }
  await restart("/todos/1e2");
  await see("任务不存在");
  await restart("/oops");
  await see("页面不存在");
  console.log("routes OK");
  mode = [{ title: "demo" }];
  click("导入");
  await see("demo");
  for (const [m, s] of [
    [503, "Error: HTTP 503"],
    [[], "Error: 业务错误：没有可导入任务"],
    [{}, "Error: 数据格式错误"],
    ["offline", "网络错误"],
    ["slow", "请求超时"],
  ]) {
    mode = m;
    click("重新加载");
    await see(s);
    console.log("mock", s);
  }
  click("重新加载");
  click("全部");
  await waitFor(() => assert.ok(signal.aborted));
  console.log("cancel OK");
} finally {
  unlinkSync("temp.mjs");
  dom.window.close();
}
