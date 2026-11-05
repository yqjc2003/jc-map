/**
 * 中国主要城市坐标
 * 用于温度数据查询的采样点
 * 数据来源: 中国气象局公开站点坐标
 */

export interface CityInfo {
  id: string;
  name: string;
  nameEn: string;
  lat: number;
  lon: number;
  province: string;
}

/**
 * 36 个主要城市（直辖市 + 省会 + 重要城市）
 */
export const CHINA_CITIES: CityInfo[] = [
  { id: "BJ", name: "北京", nameEn: "Beijing", lat: 39.9042, lon: 116.4074, province: "北京" },
  { id: "SH", name: "上海", nameEn: "Shanghai", lat: 31.2304, lon: 121.4737, province: "上海" },
  { id: "GZ", name: "广州", nameEn: "Guangzhou", lat: 23.1291, lon: 113.2644, province: "广东" },
  { id: "SZ", name: "深圳", nameEn: "Shenzhen", lat: 22.5431, lon: 114.0579, province: "广东" },
  { id: "CD", name: "成都", nameEn: "Chengdu", lat: 30.5728, lon: 104.0668, province: "四川" },
  { id: "CQ", name: "重庆", nameEn: "Chongqing", lat: 29.5630, lon: 106.5516, province: "重庆" },
  { id: "HZ", name: "杭州", nameEn: "Hangzhou", lat: 30.2741, lon: 120.1551, province: "浙江" },
  { id: "WH", name: "武汉", nameEn: "Wuhan", lat: 30.5928, lon: 114.3055, province: "湖北" },
  { id: "NJ", name: "南京", nameEn: "Nanjing", lat: 32.0603, lon: 118.7969, province: "江苏" },
  { id: "TJ", name: "天津", nameEn: "Tianjin", lat: 39.3434, lon: 117.3616, province: "天津" },
  { id: "XA", name: "西安", nameEn: "Xian", lat: 34.3416, lon: 108.9398, province: "陕西" },
  { id: "CS", name: "长沙", nameEn: "Changsha", lat: 28.2282, lon: 112.9388, province: "湖南" },
  { id: "QD", name: "青岛", nameEn: "Qingdao", lat: 36.0671, lon: 120.3826, province: "山东" },
  { id: "JN", name: "济南", nameEn: "Jinan", lat: 36.6512, lon: 117.1201, province: "山东" },
  { id: "ZZ", name: "郑州", nameEn: "Zhengzhou", lat: 34.7466, lon: 113.6253, province: "河南" },
  { id: "SY", name: "沈阳", nameEn: "Shenyang", lat: 41.8057, lon: 123.4315, province: "辽宁" },
  { id: "DL", name: "大连", nameEn: "Dalian", lat: 38.9140, lon: 121.6147, province: "辽宁" },
  { id: "HEB", name: "哈尔滨", nameEn: "Harbin", lat: 45.8038, lon: 126.5350, province: "黑龙江" },
  { id: "CC", name: "长春", nameEn: "Changchun", lat: 43.8868, lon: 125.3245, province: "吉林" },
  { id: "KM", name: "昆明", nameEn: "Kunming", lat: 25.0389, lon: 102.7183, province: "云南" },
  { id: "GY", name: "贵阳", nameEn: "Guiyang", lat: 26.6470, lon: 106.6302, province: "贵州" },
  { id: "NN", name: "南宁", nameEn: "Nanning", lat: 22.8170, lon: 108.3669, province: "广西" },
  { id: "HK", name: "海口", nameEn: "Haikou", lat: 20.0444, lon: 110.1989, province: "海南" },
  { id: "LS", name: "拉萨", nameEn: "Lhasa", lat: 29.6519, lon: 91.1721, province: "西藏" },
  { id: "XN", name: "西宁", nameEn: "Xining", lat: 36.6171, lon: 101.7782, province: "青海" },
  { id: "LZ", name: "兰州", nameEn: "Lanzhou", lat: 36.0611, lon: 103.8343, province: "甘肃" },
  { id: "YC", name: "银川", nameEn: "Yinchuan", lat: 38.4872, lon: 106.2309, province: "宁夏" },
  { id: "WLMQ", name: "乌鲁木齐", nameEn: "Urumqi", lat: 43.8256, lon: 87.6168, province: "新疆" },
  { id: "HHHT", name: "呼和浩特", nameEn: "Hohhot", lat: 40.8426, lon: 111.7511, province: "内蒙古" },
  { id: "TY", name: "太原", nameEn: "Taiyuan", lat: 37.8706, lon: 112.5489, province: "山西" },
  { id: "SJZ", name: "石家庄", nameEn: "Shijiazhuang", lat: 38.0428, lon: 114.5149, province: "河北" },
  { id: "HEF", name: "合肥", nameEn: "Hefei", lat: 31.8206, lon: 117.2272, province: "安徽" },
  { id: "NC", name: "南昌", nameEn: "Nanchang", lat: 28.6820, lon: 115.8579, province: "江西" },
  { id: "FZ", name: "福州", nameEn: "Fuzhou", lat: 26.0745, lon: 119.2965, province: "福建" },
  { id: "XM", name: "厦门", nameEn: "Xiamen", lat: 24.4798, lon: 118.0894, province: "福建" },
  { id: "TYO", name: "台北", nameEn: "Taipei", lat: 25.0330, lon: 121.5654, province: "台湾" },
];
