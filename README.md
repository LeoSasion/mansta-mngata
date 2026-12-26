# 曼斯塔 x MNGATA

服装企业 AI 经营管理交互演示。通过云纹外套 YW-01 演示商品企划、生产、渠道上新、库存和售后追溯。使用本地模拟数据。

## 打开与构建

直接打开 [经营版单文件](曼加塔-经营版.html)，或在项目目录中打开 [index.html](index.html)。为兼容已有本地链接，保留了原有文件名。

修改 layout.html、各模块脚本、样式或公司资料后，在项目根目录运行以下命令重新生成两个页面。

```sh
python -X utf8 build_site.py
```

## 回归测试

安装 Chrome 和 Python 的 Playwright 包后，在根目录运行以下命令。

```sh
python -X utf8 tests/management.py
```
