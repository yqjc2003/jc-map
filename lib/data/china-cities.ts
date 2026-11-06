/**
 * 中国主要城市坐标
 *
 * 用于天气查询的城市检索列表（在旧版温度模块基础上扩充）。
 * 坐标取城市中心附近，气象数据按 open-meteo 的网格取值，
 * 偏差几百米对天气结果没有影响。
 */

export interface CityInfo {
  id: string;
  name: string;
  /** 拼音 / 英文名，用于英文检索与备用查询 */
  nameEn: string;
  lat: number;
  lon: number;
  province: string;
}

/**
 * 主要城市（直辖市 + 省会 + 计划单列市 + 常见地级市）
 */
export const CHINA_CITIES: CityInfo[] = [
  // 直辖市
  { id: "BJ", name: "北京", nameEn: "Beijing", lat: 39.9042, lon: 116.4074, province: "北京" },
  { id: "SH", name: "上海", nameEn: "Shanghai", lat: 31.2304, lon: 121.4737, province: "上海" },
  { id: "CQ", name: "重庆", nameEn: "Chongqing", lat: 29.5630, lon: 106.5516, province: "重庆" },
  { id: "TJ", name: "天津", nameEn: "Tianjin", lat: 39.3434, lon: 117.3616, province: "天津" },

  // 省会 / 首府
  { id: "GZ", name: "广州", nameEn: "Guangzhou", lat: 23.1291, lon: 113.2644, province: "广东" },
  { id: "SZ", name: "深圳", nameEn: "Shenzhen", lat: 22.5431, lon: 114.0579, province: "广东" },
  { id: "CD", name: "成都", nameEn: "Chengdu", lat: 30.5728, lon: 104.0668, province: "四川" },
  { id: "HZ", name: "杭州", nameEn: "Hangzhou", lat: 30.2741, lon: 120.1551, province: "浙江" },
  { id: "WH", name: "武汉", nameEn: "Wuhan", lat: 30.5928, lon: 114.3055, province: "湖北" },
  { id: "NJ", name: "南京", nameEn: "Nanjing", lat: 32.0603, lon: 118.7969, province: "江苏" },
  { id: "XA", name: "西安", nameEn: "Xian", lat: 34.3416, lon: 108.9398, province: "陕西" },
  { id: "CS", name: "长沙", nameEn: "Changsha", lat: 28.2282, lon: 112.9388, province: "湖南" },
  { id: "JN", name: "济南", nameEn: "Jinan", lat: 36.6512, lon: 117.1201, province: "山东" },
  { id: "ZZ", name: "郑州", nameEn: "Zhengzhou", lat: 34.7466, lon: 113.6253, province: "河南" },
  { id: "SY", name: "沈阳", nameEn: "Shenyang", lat: 41.8057, lon: 123.4315, province: "辽宁" },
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

  // 常见地级市
  { id: "SUZ", name: "苏州", nameEn: "Suzhou", lat: 31.2989, lon: 120.5853, province: "江苏" },
  { id: "WUX", name: "无锡", nameEn: "Wuxi", lat: 31.4912, lon: 120.3119, province: "江苏" },
  { id: "CZ", name: "常州", nameEn: "Changzhou", lat: 31.8107, lon: 119.9736, province: "江苏" },
  { id: "YZ", name: "扬州", nameEn: "Yangzhou", lat: 32.3936, lon: 119.4127, province: "江苏" },
  { id: "NT", name: "南通", nameEn: "Nantong", lat: 31.9802, lon: 120.8943, province: "江苏" },
  { id: "YCJS", name: "盐城", nameEn: "Yancheng", lat: 33.3477, lon: 120.1615, province: "江苏" },
  { id: "TZ", name: "台州", nameEn: "Taizhou", lat: 28.6560, lon: 121.4207, province: "浙江" },
  { id: "JHB", name: "金华", nameEn: "Jinhua", lat: 29.0784, lon: 119.6474, province: "浙江" },
  { id: "WX", name: "无锡市", nameEn: "Wuxi", lat: 31.4912, lon: 120.3119, province: "浙江" },
  { id: "NB", name: "宁波", nameEn: "Ningbo", lat: 29.8683, lon: 121.5440, province: "浙江" },
  { id: "WZ", name: "温州", nameEn: "Wenzhou", lat: 27.9938, lon: 120.6994, province: "浙江" },
  { id: "JX", name: "嘉兴", nameEn: "Jiaxing", lat: 30.7522, lon: 120.7500, province: "浙江" },
  { id: "QD", name: "青岛", nameEn: "Qingdao", lat: 36.0671, lon: 120.3826, province: "山东" },
  { id: "YT", name: "烟台", nameEn: "Yantai", lat: 37.4638, lon: 121.4479, province: "山东" },
  { id: "WF", name: "潍坊", nameEn: "Weifang", lat: 36.7069, lon: 119.1618, province: "山东" },
  { id: "LY", name: "洛阳", nameEn: "Luoyang", lat: 34.6197, lon: 112.4540, province: "河南" },
  { id: "XZ", name: "徐州", nameEn: "Xuzhou", lat: 34.2058, lon: 117.2848, province: "江苏" },
  { id: "BD", name: "保定", nameEn: "Baoding", lat: 38.8671, lon: 115.4845, province: "河北" },
  { id: "TS", name: "唐山", nameEn: "Tangshan", lat: 39.6309, lon: 118.1802, province: "河北" },
  { id: "FS", name: "佛山", nameEn: "Foshan", lat: 23.0219, lon: 113.1214, province: "广东" },
  { id: "DG", name: "东莞", nameEn: "Dongguan", lat: 23.0207, lon: 113.7518, province: "广东" },
  { id: "ZS", name: "中山", nameEn: "Zhongshan", lat: 22.5170, lon: 113.3927, province: "广东" },
  { id: "ZH", name: "珠海", nameEn: "Zhuhai", lat: 22.2710, lon: 113.5767, province: "广东" },
  { id: "ST", name: "汕头", nameEn: "Shantou", lat: 23.3535, lon: 116.6820, province: "广东" },
  { id: "QZ", name: "泉州", nameEn: "Quanzhou", lat: 24.8741, lon: 118.6757, province: "福建" },
  { id: "GZ2", name: "赣州", nameEn: "Ganzhou", lat: 25.8310, lon: 114.9339, province: "江西" },
  { id: "WHH", name: "芜湖", nameEn: "Wuhu", lat: 31.3526, lon: 118.4331, province: "安徽" },
  { id: "LZ2", name: "柳州", nameEn: "Liuzhou", lat: 24.3255, lon: 109.4155, province: "广西" },
  { id: "GL", name: "桂林", nameEn: "Guilin", lat: 25.2736, lon: 110.2900, province: "广西" },
  { id: "SY2", name: "三亚", nameEn: "Sanya", lat: 18.2528, lon: 109.5119, province: "海南" },
  { id: "YA", name: "延安", nameEn: "Yan'an", lat: 36.5853, lon: 109.4898, province: "陕西" },
  { id: "DT", name: "大同", nameEn: "Datong", lat: 40.0904, lon: 113.2951, province: "山西" },
  { id: "BT", name: "包头", nameEn: "Baotou", lat: 40.6574, lon: 109.8403, province: "内蒙古" },
  { id: "AS", name: "鞍山", nameEn: "Anshan", lat: 41.1107, lon: 122.9946, province: "辽宁" },
  { id: "DL", name: "大连", nameEn: "Dalian", lat: 38.9140, lon: 121.6147, province: "辽宁" },
  { id: "QQHE", name: "齐齐哈尔", nameEn: "Qiqihar", lat: 47.3543, lon: 123.9180, province: "黑龙江" },
];

/** 按名称检索城市（中文名 / 拼音 / 省份，支持模糊匹配） */
export function searchCities(keyword: string, limit = 8): CityInfo[] {
  const key = keyword.trim().toLowerCase();
  if (!key) return [];

  const scored = CHINA_CITIES.map((city) => {
    const name = city.name.toLowerCase();
    const nameEn = city.nameEn.toLowerCase();
    const province = city.province.toLowerCase();

    let score = -1;
    if (name === key) score = 0;
    else if (name.startsWith(key)) score = 1;
    else if (nameEn.startsWith(key)) score = 2;
    else if (name.includes(key)) score = 3;
    else if (province.includes(key)) score = 4;
    else if (nameEn.includes(key)) score = 5;

    return { city, score };
  })
    .filter((item) => item.score >= 0)
    .sort((a, b) => a.score - b.score);

  return scored.slice(0, limit).map((item) => item.city);
}
