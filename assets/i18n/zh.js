/* Chinese for the words the scripts put on screen (labels over the 3D clips, the drawn scenes, buttons).
   The key is the English text written in stage.js / site.js. */
window.MV_TEXT = {
  // buttons
  'Play': '播放', 'Pause': '暂停', 'Close': '关闭', 'Full screen': '全屏', 'Sound on': '打开声音', 'Sound off': '关闭声音', 'Video': '视频', ' (animation)': '（动画）',
  // camera headers
  'CAM 01 · PERIMETER': 'CAM 01 · 周界', 'CAM 02 · ENTRANCE': 'CAM 02 · 入口', 'CAM 03 · YARD · AFTER HOURS': 'CAM 03 · 场院 · 闭场时段', 'CAM 04 · SIDE DRIVEWAY': 'CAM 04 · 侧车道', 'CAM 05 · FRONT ENTRANCE': 'CAM 05 · 正门入口',
  'REMOTE GUARD · LIVE VIEW': '远程值守 · 实时画面', 'OPERATOR · LIVE VIEW': '值班员 · 实时画面', 'SITE VIEW · PATROL': '全场视图 · 巡逻', 'AI ANALYTICS · ILLUSTRATION': 'AI 分析 · 示意', 'STOCK ROOM · ILLUSTRATION': '库房 · 示意', 'DECISION SUPPORT · ILLUSTRATION': '决策支持 · 示意', 'HIGH AVAILABILITY · ILLUSTRATION': '高可用 · 示意',
  // perimeter
  'PERSON': '人员', 'PERSON · TRACKING': '人员 · 跟踪中', 'NIGHT VIEW': '夜视模式', 'COLOR · 1.5× ZOOM': '彩色 · 1.5 倍变焦', 'Activity near irrigation equipment': '灌溉设备附近有人活动', 'Operator alerted · clip marked for review': '已通知值班员 · 片段标记待查',
  // entrance
  'ARRIVAL LOG': '到访记录', 'Person 1 · gate, east side': '人员 1 · 大门东侧', 'Person 2 · walkway, west side': '人员 2 · 西侧通道', 'SAVED · SEARCHABLE': '已保存 · 可检索',
  // deterrence
  'You are on camera.': '您已被摄像头拍到。', 'Please leave the area now.': '请立即离开该区域。', 'MONITORING': '监控中', 'ALERT: 3 PEOPLE': '警报：3 人', 'VOICE WARNING': '语音警示', 'ALARM ACTIVE': '警报启动', 'RESOLVED': '已处置', 'Area clear': '区域已清空', 'Event recorded with video and time': '事件已连同视频和时间留档',
  // vehicle
  'VEHICLE · PARKED': '车辆 · 停放', 'HUMAN VERIFICATION': '人工核查', 'Is this expected?': '这次靠近正常吗？', 'Yes: log the visit': '正常：记录到访', 'No: warn by speaker': '异常：喊话警告', 'Visit verified and recorded': '到访已核实并记录', 'Vehicle, person and time kept together': '车辆、人员与时间一并保存',
  // evidence
  'ITEMS MISSING': '物品缺失', 'Property damage flagged': '已标记财物损坏', 'Recording continues · operator notified': '持续录像 · 已通知值班员', 'EVIDENCE · FRONT ENTRANCE': '取证 · 正门入口', 'Export clip': '导出片段', 'Clip saved ✓': '片段已保存 ✓',
  // patrol
  'NOT SEEN BY FIXED CAMERAS': '固定摄像头看不到', 'ROBOT PATROL': '机器人巡逻', 'DRONE': '无人机', 'FIXED CAMERAS': '固定摄像头', '+ ROBOT PATROL': '+ 机器人巡逻', '+ ROBOT + DRONE': '+ 机器人 + 无人机', 'Patrol finding: person in the east yard': '巡逻发现：东侧场院有人', 'Robot and drone views sent to the operator': '机器人与无人机画面已传给值班员',
  // analytics
  'Station 1': '工位 1', 'Station 2': '工位 2', 'Station 3': '工位 3', 'Station 3 is below the benchmark': '工位 3 低于基准', 'Worth a look: workflow, stock or equipment': '建议查看：流程、物料或设备', 'BUILDING': '建筑', 'CARS · 9': '轿车 · 9', 'TRUCK': '卡车', 'DASHBOARD · SAMPLE VALUES': '数据看板 · 示例数值', 'Vehicles on site': '场内车辆',
  // inventory
  'SWITCH': '交换机', 'TECHNICIAN 07': '技术员 07', 'LOW STOCK': '库存偏低', 'LOW': '偏低', 'INVENTORY · SAMPLE DATA': '库存 · 示例数据', 'A · Cameras': 'A · 摄像头', 'B · Cables': 'B · 线缆', 'C · Switches': 'C · 交换机',
  'Check-out · Technician 07 took 1 switch': '领用 · 技术员 07 取走 1 台交换机', 'Check-in · Technician 07 returned 1 switch': '归还 · 技术员 07 交回 1 台交换机', 'Report · Dashboard updated': '报表 · 看板已更新',
  // search
  'Recognition & footage search': '识别与录像检索', 'Faces': '人脸', 'License plates': '车牌', 'Footage': '录像', 'Seen 3 times in this demo': '本演示中出现 3 次', 'Entrance camera': '入口摄像头', 'Loading dock': '装卸月台', 'Parking lot': '停车场', 'Search by plate number': '按车牌号检索', 'SAMPLE DATA ONLY': '仅为示例数据',
  // decision support
  'Cameras': '摄像头', 'Sensors': '传感器', 'Business systems': '业务系统', 'Analysis': '分析', 'THROUGHPUT VS. BENCHMARK · SAMPLE': '作业量对比基准 · 示例', 'benchmark': '基准', 'dip in aisle 3': '3 号通道下滑', 'SUGGESTED ACTION': '建议动作', 'Check aisle 3: restock timing and': '检查 3 号通道：补货时间，', 'a possible blocked lane.': '以及通道是否被堵。', 'Approve': '批准', 'Dismiss': '忽略', 'Approved ✓': '已批准 ✓',
  // failover
  'Office': '办公室', 'Server room': '机房', 'Recovery site': '灾备站点', 'Primary: fiber link': '主用：光纤链路', 'Primary link down': '主链路中断', 'Backup path, on standby': '备用路径待命', 'Backup path carrying traffic': '备用路径承载流量', 'copies of data': '数据副本', 'NORMAL': '运行正常', 'FAULT DETECTED': '发现故障', 'RUNNING ON BACKUP': '备用链路运行中', 'RESTORED': '已恢复',
};
window.MV_PATTERNS = [
  [/^PERSON (\d+)$/, '人员 $1'],
  [/^PEOPLE IN VIEW: (\d+)$/, '画面内人数：$1'],
  [/^STATION (\d+) · (\d+) CUPS?$/, '工位 $1 · $2 杯'],
  [/^Visitor (\d+)$/, '访客 $1'],
];
