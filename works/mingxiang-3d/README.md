# 明向校区三维地图

[打开地图](https://logicx200.github.io/works/mingxiang-3d/) · [轻量画质](https://logicx200.github.io/works/mingxiang-3d/#lite)

从行思楼的庭院出发，沿着台阶走向图书馆，或者在屋顶选一个位置，看看今晚的月亮会从哪栋楼后面升起。

这是太原理工大学明向校区的非官方三维外景模型，包含校园漫游、太阳投影、周边山脊和星空模拟。项目版本为 V8.1，修正了行思楼 A、C 座之间的内弧楼体。楼名、标高、通行路径和建筑形态仅作示意，不用于现场导航或工程测量。

![从南广场看图书馆和明向湖](cover.webp)

## 怎么玩

使用近期版本的 Edge、Chrome 或支持 WebGL 2 和 DecompressionStream 的浏览器。压缩模型约 30 MB，另有星表和程序。首次加载会显示进度，设备较慢时可以选择轻量画质。

| 操作 | 方法 |
| --- | --- |
| 看校园 | 左键旋转，右键平移，滚轮缩放，双击定位。按 H 回全景，L 切换地名。 |
| 走进校园 | F 切换漫游，WASD 移动，Q / E 升降。T 走图书馆南阶，U 穿地下通道。 |
| 自选观测点 | 按 P 点选地面、平台或屋顶，设置相对表面的眼高。 |
| 看星空 | 按 K 设置北京时间，选择观测位置，打开星座连线或跟踪月球。Esc 返回。 |
| 看楼影 | 选择白天时刻，再点「将此时日照应用到地图」。 |

![明向湖与图书馆](lake.webp)

地图用 5,760 个方位的山脊剖面表现地平线，结合约一万颗恒星、月相和五颗亮行星模拟天空。可选日期为 2002 至 2048 年；灯光、云层及能见度不是实时气象。标记校对和收藏点只保存在当前浏览器，不会自动提交到网站。

![行思楼东侧向庭院内弯的连接楼](xingsi.webp)

## 本地运行与构建

在线版只从本站加载文件，不需要密钥、数据库或第三方 CDN。将本目录完整保存后，在此目录执行以下命令，然后访问本机的 8000 端口：

```bash
python -m http.server 8000 --bind 127.0.0.1
```

查看器源码在 src，assets 存放模型分块、导航栅格、小地图和天文数据。已构建的页面可以直接静态托管。修改源码后使用 Python 3.10+ 和 Bun 执行以下命令，无需安装额外依赖：

```bash
python build.py
python build.py --offline
```

第一条命令生成在线版 index.html，第二条生成可双击打开的 mingxiang-offline.html。在线版校验每个分块的大小，并在安全上下文中核对 SHA-256。按 src/scene.json 顺序合并模型分块并解压 gzip 即可得到 GLB。动态日照、星空与交互标注只在网页中运行。

## 数据与致谢

- 校内建筑和外景为近似重建。校名、校徽等相关标识权益归学校。请勿将本站视为校方发布的地图。
- 地形参考山西 WGS84 高程栅格及 [Mapzen Terrain Tiles / NASA / USGS](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。周边院校为示意白模，平面参考 Esri World Imagery 及影像提供者，未将卫星图直接贴入场景。
- [Three.js r170](https://threejs.org/) 及相关组件，MIT，见 [许可](src/package/LICENSE)。
- [Big Sky](https://github.com/steveberardi/bigsky) / [Starplot](https://github.com/steveberardi/starplot)，MIT，见 [星表许可](src/celestial/LICENSE)。主要恒星来源为 Hipparcos 和 Tycho。日月行星参考 NASA / JPL DE421，使用 Skyfield 生成离线采样表。
