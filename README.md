# OfferReady

在浏览器中用一份简历练习三道面试题。答完一题，服务端判断是否追问。结束后可以逐题回看主答、追问和未回答的内容。

## 运行示例

使用 Python 3.12+、Node.js 24 和 npm。从仓库根目录打开两个 PowerShell 终端。首次运行请使用虚构简历，服务会在本机保存数据。

**启动 API**

~~~powershell
python -m venv .venv
Set-Location backend
..\.venv\Scripts\python.exe -m pip install -e ".[dev]"
..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
~~~

**启动页面**

~~~powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

打开[应用](http://127.0.0.1:5173/)或查看 [API 文档](http://127.0.0.1:8000/docs)。试着在一道题只答几个字，在另一道题完整描述一段经历，比较两次提交后进入的状态。

## 从一次作答读懂代码

| 环节 | 实现 |
| --- | --- |
| 草稿和提交 | [前端 API](frontend/src/api.ts) 提交回答，用响应更新页面。未提交的草稿保存在浏览器 |
| 面试推进 | [FastAPI 路由](backend/main.py) 读取会话，将回答交给[状态机](backend/src/offerready/interview.py)。主答不足 10 个字符时进入一次追问 |
| 存档 | [文件存储](backend/src/offerready/storage.py) 先写临时文件，再替换目标 JSON。会话数据位于本机 backend/data 目录 |
| 复盘 | [报告生成](backend/src/offerready/report.py) 根据已保存的作答生成逐题记录，未答题保留未答状态 |

当前版本使用固定题库和规则追问，无需模型密钥。[流式展示](frontend/src/lib/useInterviewStream.ts)使用模拟事件。报告只反映练习记录。

## 测试

在 backend 目录运行 `..\.venv\Scripts\python.exe -m pytest -q`，在 frontend 目录运行 `npm.cmd test`。可以从[状态机测试](backend/tests/test_interview.py)、[存档测试](backend/tests/test_storage.py)和[分包测试](frontend/tests/chunkStability.test.ts)开始。

[初版产品需求](需求文档.md) · [开发命令](开发命令速查.md)
