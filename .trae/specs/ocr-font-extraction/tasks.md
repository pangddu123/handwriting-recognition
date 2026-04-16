# Tasks

- [x] Task 1: 搭建OCR和图像处理依赖
  - [x] SubTask 1.1: 更新requirements.txt，添加paddleocr、paddlepaddle-gpu、opencv-python-headless、Pillow依赖
  - [x] SubTask 1.2: 在backend/config.py中添加OCR相关配置（GPU设备、OCR模型语言、图像处理参数）
  - [x] SubTask 1.3: 创建backend/services/image_processor.py，实现图像预处理（灰度化、自适应二值化、去噪、归一化）

- [x] Task 2: 实现OCR字符检测与识别服务
  - [x] SubTask 2.1: 创建backend/services/ocr_service.py，封装PaddleOCR引擎初始化（GPU模式）和文字检测/识别接口
  - [x] SubTask 2.2: 实现字符裁剪功能：根据OCR返回的bounding box从原图裁剪单个字符图像
  - [x] SubTask 2.3: 创建backend/api/ocr.py蓝图，提供上传图片、触发OCR、获取结果的API端点

- [x] Task 3: 实现骨架化笔画路径提取
  - [x] SubTask 3.1: 在image_processor.py中实现Zhang-Suen细化算法进行字符骨架化
  - [x] SubTask 3.2: 实现骨架连通域分析，提取各笔画中心线（8邻域路径追踪）
  - [x] SubTask 3.3: 将提取的笔画中心线转换为点序列格式，与手动采集的strokes数据格式对齐（归一化坐标0-1）
  - [x] SubTask 3.4: 复用现有stroke_processor.py的处理流程对提取路径做后处理（去冗余点、平滑、重采样）

- [x] Task 4: 集成标准笔顺数据库
  - [x] SubTask 4.1: 创建data/stroke_order/目录，编写或获取GB13000常用汉字笔顺数据（JSON格式：字 → 笔画数、各笔画类型序列）
  - [x] SubTask 4.2: 创建backend/services/stroke_order_service.py，实现笔顺查询接口
  - [x] SubTask 4.3: 实现笔画路径与笔顺匹配算法：根据笔画几何特征（方向角、起止点）将骨架化笔画与标准笔顺笔画类型对应
  - [x] SubTask 4.4: 实现按标准笔顺序号排列笔画路径的逻辑，笔顺缺失时使用启发式排序

- [x] Task 5: 实现OCR批量导入Web界面
  - [x] SubTask 5.1: 创建frontend/templates/ocr_collect.html，包含文件上传区域（支持拖拽）、处理进度显示、结果审核面板
  - [x] SubTask 5.2: 创建frontend/static/ocr_collect.js，实现上传交互、进度轮询、字符审核（确认/修改/删除）和批量导入逻辑
  - [x] SubTask 5.3: 在首页（index.html）添加"OCR批量导入"入口按钮，与"手动逐字采集"并列展示
  - [x] SubTask 5.4: 在backend/app.py中注册OCR蓝图并配置路由

- [x] Task 6: 集成测试与验证
  - [x] SubTask 6.1: 准备测试用手写文档样本图片，测试OCR检测和识别准确率
  - [x] SubTask 6.2: 验证骨架化提取的笔画路径质量：与手动采集路径对比，确认路径连续性和形状保真度
  - [x] SubTask 6.3: 验证笔顺匹配准确性：对常用50字测试，确认笔画顺序正确率
  - [x] SubTask 6.4: 端到端测试：OCR提取 → 笔画路径 → G-code生成，确认全流程可用

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 1
- Task 4 独立（可与Task 2、3并行）
- Task 5 依赖 Task 2 和 Task 3
- Task 6 依赖 Task 4 和 Task 5
