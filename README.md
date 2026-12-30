# 程序员的租房、合租与居家环境指南

写给漂泊在外的程序员：聚焦**不破墙、可随搬家带走、租房与合租直接适用**的日常居住常识，把看房避坑、合租分账、窄桌工位、灯光降噪、室内 CO₂ 与温湿度、水电网络、清洁化学和用电防火安全整理成可查、可算的静态存档与本地工具台。

- **在线工具台**：https://zyaochen.github.io/programmer-living-guide/
- **12 章公开笔记**：https://zyaochen.github.io/programmer-living-guide/notes/

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `workbench/` | 根路径 `/` 纯静态浏览器工具台（窄桌工位人体工学图解器、合租电费分摊与跳闸功率器、居家污渍化学与安全 30 秒速查、看房/合租签约/退租现场清单） |
| `book/` | 12 章实用指南存档（`LIVE-01`–`LIVE-12`），涵盖手算示例、结构图解、对比清单、手机/现场自测步骤与国家/行业标准出处 |
| `calc/` | 与 12 章一一对应的纯标准库复算脚本（`calc/01.py`–`calc/12.py`），无第三方依赖 |
| `tools/` | 文档格式与引用双向门禁（`check_book.py`）、脚本批量复算（`lab.py`）与双层站点构建（`build_site.py`） |

## 本地运行与核验

```bash
# 运行全部 12 章纯标准库复算脚本
python3 tools/lab.py --all

# 校验 12 章格式、公式语法与参考资料双向对账
python3 tools/check_book.py --all

# 运行单元测试
python3 -m unittest discover -s tools -p 'test_*.py'
python3 -m unittest discover -s docs-site -p 'test_*.py'

# 本地构建统一静态站点（site/ 为工具台，site/notes/ 为公开笔记）
pip install -r docs-site/requirements.txt
python3 tools/build_site.py
```

## 使用边界

- 工具台所有计算与清单勾选仅保存在当前浏览器本地（`localStorage`），不上传任何数据。
- 租约纠纷与应急处置涉及地区差异，关键合同条款与突发险情请以当地法规和消防/急救官方指引为准。

## License

MIT
