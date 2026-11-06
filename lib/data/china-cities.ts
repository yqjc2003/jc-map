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

/**
 * 城市名归一化：去掉结尾的行政区划后缀
 *
 * 本地列表用「苏州」「北京」这种简称，天地图行政区划搜索返回的是
 * 「苏州市」「北京市」这种全称，不统一的话列表和天气卡片上会出现
 * 「苏州 江苏」和「阳泉市 山西省」两种风格，所以统一去掉结尾的「市」。
 *
 * 「大理白族自治州」这类不以「市」结尾的名字保持原样。
 */
export function normalizeCityName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 1) return trimmed;
  return trimmed.replace(/市$/, "") || trimmed;
}

/**
 * 省级行政区名称归一化
 *
 * 天地图返回「江苏省」「广西壮族自治区」「北京市」，本地列表用「江苏」
 * 「广西」「北京」，这里统一成短名，便于展示与比对。
 */
export function normalizeProvinceName(province: string): string {
  let name = province.trim();
  if (!name) return name;

  name = name.replace(/(特别行政区|自治区|自治州|自治县|地区|省|市)$/, "");
  // 「广西壮族自治区」→「广西壮族」→「广西」
  name = name.replace(/(壮族|回族|维吾尔族?|特别)$/, "");
  return name || province.trim();
}

/**
 * 判断两个候选是否指向同一个城市
 *
 * 天地图行政区划搜索的坐标是行政区面上的代表点，和本地列表的城市中心
 * 可能差好几公里，光靠坐标去重会把「北京」和「北京市」当成两个城市，
 * 所以这里再按归一化后的名称 + 省份比一次。
 */
export function isSameCity(a: CityInfo, b: CityInfo): boolean {
  if (normalizeCityName(a.name) !== normalizeCityName(b.name)) return false;

  const provinceA = normalizeProvinceName(a.province);
  const provinceB = normalizeProvinceName(b.province);

  // 有一方没有省份信息时只能按名称判断
  if (!provinceA || !provinceB) return true;

  return (
    provinceA === provinceB ||
    provinceA.startsWith(provinceB) ||
    provinceB.startsWith(provinceA)
  );
}

/**
 * 拼音片段是否落在音节边界上
 *
 * 拼音音节一定以元音或 n / ng 结尾（an、en、in、un、ang、eng、ong…），
 * 所以「zhou」落在「chang|zhou」的边界上，是合法的片段；而「hangzhou」
 * 落在「c|hangzhou」的中间，会把「ch」这个声母劈成两半，就是误命中。
 *
 * @param name 拼音名（小写）
 * @param index 片段起始位置
 */
function isPinyinSyllableBoundary(name: string, index: number): boolean {
  if (index <= 0) return true;

  const prev = name[index - 1];
  // 元音结尾：一定是音节边界
  if (/[aeiou]/.test(prev)) return true;
  // n 结尾（an / en / in / un）或 ng 结尾（ang / eng / ong / ing）
  if (prev === "n") return true;
  if (prev === "g" && name[index - 2] === "n") return true;

  return false;
}

/**
 * 拼音片段是否至少有一处落在音节边界上
 *
 * @param nameEn 拼音名（小写）
 * @param key 查询片段
 * @param strict 是否校验音节边界
 */
function hasPinyinTailMatch(
  nameEn: string,
  key: string,
  strict: boolean
): boolean {
  if (!strict) return true;

  let index = nameEn.indexOf(key);
  while (index !== -1) {
    if (isPinyinSyllableBoundary(nameEn, index)) return true;
    index = nameEn.indexOf(key, index + 1);
  }
  return false;
}

/** 按名称检索城市（中文名 / 拼音 / 省份，支持模糊匹配） */
export function searchCities(keyword: string, limit = 8): CityInfo[] {
  const key = keyword.trim().toLowerCase();
  if (!key) return [];

  // 「北京市」这类带后缀的输入也能命中本地的「北京」
  const normKey = normalizeCityName(key).toLowerCase();

  // 拼音片段较短（3 个字母以内）时容易歧义，不做音节边界校验
  const strictPinyin = key.length >= 4 && /^[a-z]+$/.test(key);

  const scored = CHINA_CITIES.map((city) => {
    const name = city.name.toLowerCase();
    const normName = normalizeCityName(city.name).toLowerCase();
    const nameEn = city.nameEn.toLowerCase();
    const province = city.province.toLowerCase();

    let score = -1;
    if (name === key || normName === normKey) score = 0;
    else if (name.startsWith(key) || normName.startsWith(normKey)) score = 1;
    else if (nameEn.startsWith(key)) score = 2;
    else if (name.includes(key) || normName.includes(normKey)) score = 3;
    else if (province.includes(key)) score = 4;
    else if (nameEn.includes(key) && hasPinyinTailMatch(nameEn, key, strictPinyin))
      score = 5;

    return { city, score };
  })
    .filter((item) => item.score >= 0)
    .sort((a, b) => a.score - b.score);

  return scored.slice(0, limit).map((item) => item.city);
}
