# 程序员的租房、合租与居家环境指南

写给漂泊在外的程序员：聚焦**不破墙、低成本、搬家能带走**的租房与合租日常常识，把看房避坑、签合同、合租分账、窄桌工位、灯光降噪、室内通风温湿度、水电网络、日常清洁和用电防火整理成好查好算的笔记与离线可用本地小工具。

- **在线工具台（支持 PWA 离线缓存）**：https://zyaochen.github.io/programmer-living-guide/
- **12 章公开笔记**：https://zyaochen.github.io/programmer-living-guide/notes/

<p align="center">
  <img src="book/images/fig-04-narrow-desk-depth.svg" alt="60 cm 窄桌工位原装底座与 C 型悬臂支架视距对比" width="820" />
</p>

## 在线工具台模块（`/`）

| 模块 | 核心功能 | 对应章节与脚本 |
| --- | --- | --- |
| `01` 窄桌工位图解器 | 身高/桌高/桌深/离墙间隙/机械键盘补偿实时侧视 SVG，对齐 `calc/04.py` 口径 | `LIVE-04` · `calc/04.py` |
| `02` 合租电费、跳闸与快表秒表 | 城市阶梯预设、上月→本月表底算差、水网公摊、精确到分守恒的微信对账单；多台电器并发功率与 10A 排插红线；10 脉冲测快表秒表 | `LIVE-03`, `LIVE-08` · `calc/03.py`, `calc/08.py` |
| `03` 污渍混用与安全 30 秒速查 | 8 类常见污渍酸碱/机制速查、清洁剂两两混用红绿灯检查器、5 类突发险情 30 秒处置卡 | `LIVE-10`, `LIVE-11` · `calc/10.py`, `calc/11.py` |
| `04` 看房比价、采光与室内空气 | 两套房源真实月成本比价（民/商电 + 中介/服务费）、提前退租 vs 转租盈亏平衡、冬至正午采光遮挡 SVG、关窗 CO₂ 与北墙结露防霉估算 | `LIVE-01`, `LIVE-02`, `LIVE-07` · `calc/01.py`, `calc/02.py`, `calc/07.py` |
| `05` 多房源核对清单 | 支持多套房源档案切换对比、逐项现场短备注、复制与打印；离线 PWA 适配看房弱网现场 | `LIVE-01`, `LIVE-02`, `LIVE-12` |

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `workbench/` | 根路径 `/` 纯静态浏览器工具台（`calc_core.js` 纯计算模块 + `app.js` 交互 + PWA 离线缓存） |
| `book/` | 12 章实用笔记（`LIVE-01`–`LIVE-12`），配 17 张矢量图解、现场排查步骤、工具台直达链接与国标/行标出处 |
| `calc/` | 与 12 章对应的纯标准库验算脚本（`calc/01.py`–`calc/12.py`），无第三方依赖 |
| `tools/` | 文档校验（`check_book.py`）、批量验算（`lab.py`）与双层站点构建及断链自检（`build_site.py`） |

## 本地运行与校验

```bash
# 运行全部 12 章纯标准库验算脚本（也支持 python3 tools/lab.py all 或指定章号）
python3 tools/lab.py --all

# 校验 12 章格式、公式语法与参考资料对账
python3 tools/check_book.py --all

# 校验工具台纯计算模块与 calc/*.py 数值一致性
node --check workbench/calc_core.js && node --check workbench/app.js
node workbench/test_calc_core.js

# 运行 Python 单元测试
python3 -m unittest discover -s tools -p 'test_*.py'
python3 -m unittest discover -s docs-site -p 'test_*.py'

# 本地构建静态站点（site/ 为工具台，site/notes/ 为公开笔记）
pip install -r docs-site/requirements.txt
python3 tools/build_site.py
```

## 说明

- 工具台所有计算、房源备注与清单勾选仅保存在当前浏览器本地（`localStorage`），不上传任何数据。
- 租房合同纠纷与突发险情存在地区差异，具体条款和急救处置请以当地法规及官方消防/医疗指引为准。

## License

MIT
