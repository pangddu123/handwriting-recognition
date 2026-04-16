# Tasks

- [x] Task 1: 搭建项目基础结构
  - [x] SubTask 1.1: 初始化Python项目，创建目录结构（backend、frontend、data、output等）
  - [x] SubTask 1.2: 创建requirements.txt，列出依赖（Flask/FastAPI、numpy等）
  - [x] SubTask 1.3: 编写项目配置文件，包含硬件参数、常用字列表、默认模板等

- [x] Task 2: 实现手写字体采集Web界面
  - [x] SubTask 2.1: 创建Flask/FastAPI后端服务，提供字体采集API
  - [x] SubTask 2.2: 创建前端HTML页面，包含Canvas手写画布和引导界面
  - [x] SubTask 2.3: 实现笔画数据采集：记录Canvas上的鼠标/触摸轨迹坐标和时间戳
  - [x] SubTask 2.4: 实现常用字列表展示和采集进度追踪

- [x] Task 3: 实现字体路径数字化处理
  - [x] SubTask 3.1: 实现笔画数据预处理：去噪、冗余点去除、曲线平滑
  - [x] SubTask 3.2: 实现笔画归一化：将坐标归一化到标准字格（如100x100）
  - [x] SubTask 3.3: 实现字体路径数据库（JSON文件存储），支持存取和查询

- [x] Task 4: 实现教案模板引擎
  - [x] SubTask 4.1: 定义模板数据格式（JSON Schema），包含字段名称、坐标、字号、行间距
  - [x] SubTask 4.2: 创建默认教案模板（根据常见教案格式）
  - [x] SubTask 4.3: 实现模板编辑界面：上传教案扫描图并标注字段区域
  - [x] SubTask 4.4: 实现文字排版算法：根据字段区域大小自动换行、调整字间距

- [x] Task 5: 实现G-code生成模块
  - [x] SubTask 5.1: 实现手写笔画路径到G-code运动的转换（包含抬笔/落笔）
  - [x] SubTask 5.2: 实现压力模拟：通过Z轴微调模拟书写力度变化（起笔重、收笔轻）
  - [x] SubTask 5.3: 实现厚教案适配：Z轴高度校准和配置
  - [x] SubTask 5.4: 实现完整G-code文件生成：整合所有字段的书写指令，包含定位移动

- [x] Task 6: 实现硬件配置模块
  - [x] SubTask 6.1: 定义硬件配置参数格式（工作面积、速度、Z轴行程等）
  - [x] SubTask 6.2: 创建常见硬件预设配置（3D打印机改装、GRBL写字机）
  - [x] SubTask 6.3: 实现硬件配置管理界面

- [x] Task 7: 集成测试与验证
  - [x] SubTask 7.1: 端到端测试：采集字体 → 填充模板 → 生成G-code完整流程
  - [x] SubTask 7.2: 使用G-code可视化工具验证生成的书写路径是否正确

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 2
- Task 4 依赖 Task 1
- Task 5 依赖 Task 3 和 Task 4
- Task 6 依赖 Task 1
- Task 7 依赖 Task 5 和 Task 6
