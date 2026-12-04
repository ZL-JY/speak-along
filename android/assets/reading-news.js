'use strict';

const readingNewsUpdated = '2026-12';

const readingNews = [
  {
    id: 'pandora', title: 'Pandora begins studying exoplanets and host stars', source: 'NASA', date: '2026-10-14',
    url: 'https://science.nasa.gov/category/missions/pandora-missions/',
    text: 'NASA\'s Pandora mission has begun observing planets around other stars. It is the first small satellite launched through the agency\'s Astrophysics Pioneers program. Pandora will help scientists separate the faint light of a planet\'s atmosphere from the bright activity of its host star.',
    zh: '美国国家航空航天局的「潘多拉」任务已经开始观测围绕其他恒星运行的行星。它是该机构「天体物理先驱」计划发射的第一颗小型卫星。「潘多拉」将帮助科学家把行星大气的微弱光线与宿主恒星的明亮活动区分开来。',
  },
  {
    id: 'euclid-dr1', title: 'Euclid releases data for a 3D map of the Universe', source: 'ESA', date: '2026-11-12',
    url: 'https://www.esa.int/articles/about-us/directorates/science/euclid/euclid-lays-the-foundation-for-its-best-ever-3d-map-of-the-universe',
    text: 'The European Space Agency released the first major set of data from its Euclid mission in November 2026. The data come from about thirteen months of observations and include more than a billion objects. Scientists will use the catalog to build a three-dimensional map of the Universe and study dark matter and dark energy.',
    zh: '欧洲空间局于 2026 年 11 月发布了「欧几里得」任务的第一个大型数据集。这些数据来自约 13 个月的观测，包含超过十亿个天体。科学家将利用这份星表构建宇宙的三维地图，并研究暗物质和暗能量。',
  },
  {
    id: 'hera-arrival', title: 'Hera arrives at the Didymos asteroid system', source: 'ESA', date: '2026-10-07',
    url: 'https://www.esa.int/esatv/Videos/2026/10/The_Incredible_Adventures_of_the_Hera_mission_The_space_detectives_arrive/',
    text: 'The European Space Agency\'s Hera spacecraft arrived at the Didymos asteroid system in October 2026 after a two-year journey. Hera is studying Dimorphos, the small moon that NASA\'s DART mission struck in 2022. The spacecraft and its two small companions will measure the asteroid\'s structure and the effects of the impact.',
    zh: '欧洲空间局的「赫拉」探测器经过两年飞行，于 2026 年 10 月抵达「迪迪莫斯」小行星系统。「赫拉」正在研究「双卫一」，也就是 2022 年被美国国家航空航天局 DART 任务撞击的小卫星。探测器及其两个小型伴飞器将测量这颗小行星的结构和撞击造成的影响。',
  },
  {
    id: 'blue-ghost', title: 'Blue Ghost reaches the Moon', source: 'NASA', date: '2025-03-02',
    url: 'https://www.nasa.gov/news-release/touchdown-carrying-nasa-science-fireflys-blue-ghost-lands-on-moon/',
    text: 'A spacecraft called Blue Ghost landed on the Moon in March 2025. It carried ten NASA instruments to study the lunar surface. After landing, the team began checking the instruments and preparing them to collect data.',
    zh: '2025 年 3 月，一艘名叫「蓝色幽灵」的航天器在月球着陆。它携带了十台美国国家航空航天局的仪器，用来研究月球表面。着陆后，团队开始检查这些仪器，为采集数据做准备。',
  },
  {
    id: 'sun-poles', title: 'A new view of the Sun', source: 'ESA', date: '2025-06-11',
    url: 'https://www.esa.int/Science_Exploration/Space_Science/Solar_Orbiter/Solar_Orbiter_gets_world-first_views_of_the_Sun_s_poles',
    text: 'The Solar Orbiter spacecraft has taken new pictures of the Sun from a different angle. Its tilted orbit gave scientists a clearer look at the south pole. The pictures could help them understand how the Sun changes over time.',
    zh: '太阳轨道探测器从不同角度拍摄了新的太阳图像。它的倾斜轨道让科学家能更清楚地观察太阳南极。这些图像有望帮助科学家了解太阳如何随时间变化。',
  },
  {
    id: 'comet', title: 'A visitor from another star system', source: 'NASA', date: '2025-07-01',
    url: 'https://science.nasa.gov/solar-system/comets/3i-atlas/',
    text: 'A telescope in Chile spotted an unusual comet in July 2025. The path of the comet showed that it came from outside our solar system. It is the third known object that scientists have seen pass through our solar system from interstellar space.',
    zh: '2025 年 7 月，智利的一台望远镜发现了一颗不同寻常的彗星。它的轨迹显示，它来自太阳系之外。这是科学家已知的第三个从星际空间穿过太阳系的天体。',
  },
  {
    id: 'hurricane', title: 'NOAA reviews the Atlantic hurricane season', source: 'NOAA', date: '2025-11',
    url: 'https://www.noaa.gov/news-release/2025-atlantic-hurricane-season-marked-by-striking-contrasts',
    text: 'The Atlantic produced thirteen named storms during the 2025 hurricane season. Five became hurricanes, and four of those grew into major hurricanes. NOAA reported that the season had both quiet periods and very powerful storms.',
    zh: '2025 年大西洋飓风季共出现 13 场获命名的风暴。其中五场发展成飓风，四场达到强飓风级别。美国国家海洋和大气管理局报告称，这个季节既有平静时段，也出现了威力很强的风暴。',
  },
  {
    id: 'crew-ten', title: 'Four crew members return to Earth', source: 'NASA', date: '2025-08-09',
    url: 'https://www.nasa.gov/mission/expedition-73/',
    text: 'Four crew members returned to Earth after working aboard the International Space Station. They had arrived at the station in March and splashed down in August 2025. While in orbit, the crew supported scientific research on the station.',
    zh: '四名机组人员在国际空间站工作结束后返回地球。他们于 3 月抵达空间站，并于 2025 年 8 月在海面溅落。在轨期间，他们参与了空间站上的科学研究。',
  },
];
