import React, { useState, useEffect, Profiler } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useParams,
  Navigate,
} from "react-router-dom";
import "./style.css";

type Todo = { id: number; text: string; completed: boolean };
function load(): Todo[] {
  try {
    const a: unknown = JSON.parse(localStorage.getItem("todos") || "[]");
    if (!Array.isArray(a)) return [];
    const ids = new Set<number>();
    return a.filter((t) => {
      if (
        !t ||
        !Number.isSafeInteger(t.id) ||
        t.id <= 0 ||
        ids.has(t.id) ||
        typeof t.text !== "string" ||
        !t.text.trim() ||
        typeof t.completed !== "boolean"
      )
        return false;
      ids.add(t.id);
      return true;
    });
  } catch {
    return [];
  }
}
function useDraft(initial = "") {
  const [value, set] = useState(initial);
  const [error, warn] = useState("");
  return {
    value,
    error,
    change: (s: string) => {
      set(s);
      warn("");
    },
    submit: (save: (text: string) => void) => {
      if (!value.trim()) return warn("请输入任务内容");
      save(value.trim());
      set("");
    },
  };
}
function Editor({
  save,
  initial = "",
}: {
  save: (text: string) => void;
  initial?: string;
}) {
  const d = useDraft(initial);
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          d.submit(save);
        }}
      >
        <input
          aria-label="任务内容"
          placeholder="写下下一件要做的事"
          value={d.value}
          onChange={(e) => d.change(e.target.value)}
        />
        <button className="primary">{initial ? "保存" : "添加"}</button>
      </form>
      {d.error && <small role="alert">{d.error}</small>}
    </>
  );
}
function Remote({ add }: { add: (s: string) => void }) {
  const [attempt, retry] = useState(0);
  const [result, show] = useState<{ titles?: string[]; error?: string }>({});
  useEffect(() => {
    const controller = new AbortController();
    let active = true,
      expired = false;
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, 5000);
    async function request() {
      try {
        const r = await fetch(
          import.meta.env.VITE_API_URL ||
            "https://jsonplaceholder.typicode.com/todos?_limit=5",
          { signal: controller.signal },
        );
        if (!r.ok) throw Error("HTTP " + r.status);
        const data: unknown = await r.json();
        if (
          !Array.isArray(data) ||
          !data.every((t) => typeof t?.title === "string" && t.title.trim())
        )
          throw Error("数据格式错误");
        if (!data.length) throw Error("业务错误：没有可导入任务");
        if (active) show({ titles: data.map((t) => t.title.trim()) });
      } catch (e) {
        if (active)
          show({
            error: expired
              ? "请求超时"
              : e instanceof SyntaxError
                ? "数据格式错误"
                : e instanceof TypeError
                  ? "网络错误"
                  : String(e),
          });
      } finally {
        clearTimeout(timer);
      }
    }
    void request();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  return (
    <>
      <h2>示例导入</h2>
      {result.error ||
        result.titles?.map((s, i) => (
          <article key={i}>
            {s}
            <button onClick={() => add(s)}>添加</button>
          </article>
        )) ||
        "加载中…"}
      <button
        onClick={() => {
          show({});
          retry((n) => n + 1);
        }}
      >
        重新加载
      </button>
    </>
  );
}
function Detail({ items }: { items: Todo[] }) {
  const { id = "" } = useParams();
  const t =
    /^[1-9]\d*$/.test(id) &&
    Number.isSafeInteger(Number(id)) &&
    items.find((x) => x.id === Number(id));
  return t ? (
    <>
      <h2>{t.text}</h2>
      {t.completed ? "已完成" : "未完成"}
    </>
  ) : (
    <h2>任务不存在</h2>
  );
}
function App() {
  const [items, setItems] = useState(load);
  const [failed, fail] = useState(false);
  const [edit, select] = useState(0);
  useEffect(() => {
    try {
      localStorage.setItem("todos", JSON.stringify(items));
      fail(false);
    } catch {
      fail(true);
    }
  }, [items]);
  function add(text: string) {
    setItems((prev) => {
      const ids = new Set(prev.map((t) => t.id));
      let id = 1;
      while (ids.has(id)) id++;
      return [...prev, { id, text, completed: false }];
    });
  }
  function list(mode: string) {
    const visible = items.filter(
      (t) => mode === "全部" || t.completed === (mode === "归档"),
    );
    return (
      <>
        <h2>
          {mode} · {visible.length}
        </h2>
        {mode !== "归档" && <Editor save={add} />}
        <Profiler
          id="list"
          onRender={(_, phase) => {
            if (import.meta.env.DEV) console.debug("list:" + phase);
          }}
        >
          {visible.map((t) => (
            <article key={t.id}>
              <input
                type="checkbox"
                aria-label="切换完成"
                checked={t.completed}
                onChange={() =>
                  setItems((p) =>
                    p.map((x) =>
                      x.id === t.id ? { ...x, completed: !x.completed } : x,
                    ),
                  )
                }
              />
              {edit === t.id ? (
                <Editor
                  initial={t.text}
                  save={(text) => {
                    setItems((p) =>
                      p.map((x) => (x.id === t.id ? { ...x, text } : x)),
                    );
                    select(0);
                  }}
                />
              ) : (
                <Link
                  className={t.completed ? "done" : ""}
                  to={"/todos/" + t.id}
                >
                  {t.text}
                </Link>
              )}
              <button onClick={() => select(edit === t.id ? 0 : t.id)}>
                {edit === t.id ? "取消" : "编辑"}
              </button>
              <button
                onClick={() => {
                  select(0);
                  setItems((p) => p.filter((x) => x.id !== t.id));
                }}
              >
                删除
              </button>
            </article>
          ))}
          {!visible.length && <p>这里还没有任务</p>}
        </Profiler>
      </>
    );
  }
  return (
    <main>
      <header>
        我的清单{" "}
        <span>
          {items.filter((t) => t.completed).length} / {items.length} 已完成
        </span>
      </header>
      <nav>
        {["全部", "待办", "归档", "导入"].map((s, i) => (
          <NavLink
            end
            key={s}
            to={["/todos", "/active", "/archive", "/import"][i]}
          >
            {s}
          </NavLink>
        ))}
      </nav>
      {failed && <small>写入失败，本次更改仅在当前页面有效</small>}
      <Routes>
        <Route path="/" element={<Navigate replace to="/todos" />} />
        <Route path="/todos" element={list("全部")} />
        <Route path="/active" element={list("待办")} />
        <Route path="/archive" element={list("归档")} />
        <Route path="/todos/:id" element={<Detail items={items} />} />
        <Route path="/import" element={<Remote add={add} />} />
        <Route path="*" element={<h2>页面不存在</h2>} />
      </Routes>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <App />
  </BrowserRouter>,
);
