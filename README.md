# 程序员的租房、合租与居家环境指南

写给漂泊在外的程序员：聚焦**不破墙、低成本、搬家能带走**的租房与合租日常常识，把看房避坑、签合同、合租分账、窄桌工位、灯光降噪、室内通风温湿度、水电网络、日常清洁和用电防火整理成好查好算的笔记与本地小工具。

- **在线工具台**：https://zyaochen.github.io/programmer-living-guide/
- **12 章公开笔记**：https://zyaochen.github.io/programmer-living-guide/notes/

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `workbench/` | 根路径 `/` 纯静态浏览器工具台（窄桌工位尺寸图、合租电费分摊与跳闸估算、污渍清洁与居家安全速查、看房/签约/退租现场清单） |
| `book/` | 12 章实用笔记（`LIVE-01`–`LIVE-12`），配 17 张矢量图解、现场排查步骤与国家/行业标准出处 |
| `calc/` | 与 12 章对应的纯标准库验算脚本（`calc/01.py`–`calc/12.py`），无第三方依赖 |
| `tools/` | 文档校验（`check_book.py`）、批量验算（`lab.py`）与双层站点构建（`build_site.py`） |

## 本地运行与校验

```bash
# 运行全部 12 章纯标准库验算脚本
python3 tools/lab.py --all

# 校验 12 章格式、公式语法与参考资料对账
python3 tools/check_book.py --all

# 运行单元测试
python3 -m unittest discover -s tools -p 'test_*.py'
python3 -m unittest discover -s docs-site -p 'test_*.py'

# 本地构建静态站点（site/ 为工具台，site/notes/ 为公开笔记）
pip install -r docs-site/requirements.txt
python3 tools/build_site.py
```

## 说明

- 工具台所有计算与清单勾选仅保存在当前浏览器本地（`localStorage`），不上传任何数据。
- 租房合同纠纷与突发险情存在地区差异，具体条款和急救处置请以当地法规及官方消防/医疗指引为准。

## License

MIT
