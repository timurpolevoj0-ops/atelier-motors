module.exports = {
  engine: {
    name: 'Двигатель S58',
    category: 'Силовой агрегат',
    description: 'Рядный шестицилиндровый двигатель M TwinPower Turbo.',
    source: 'https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-motordetails.html',
    specs: [
      ['Модель', 'BMW S58'], ['Объём', '2 993 см³'], ['Мощность', '510 л. с. / 375 кВт'],
      ['Крутящий момент', '650 Н·м'], ['Наддув', 'Две турбины'],
    ],
  },
  brakes: {
    name: 'Тормозная система',
    category: 'Тормоза',
    description: 'Заводские варианты тормозов BMW M4 Competition G82.',
    source: 'https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-brakes.html',
    variants: {
      compound: {
        name: 'M Compound',
        specs: [['Комплектация', 'Стандартная'], ['Передние диски', '380 × 36 мм'], ['Задние диски', '370 × 24 мм'],
          ['Передние суппорты', '6-поршневые'], ['Задние суппорты', '1-поршневые']],
      },
      ceramic: {
        name: 'M Carbon ceramic',
        specs: [['Комплектация', 'Опция'], ['Передние диски', '400 × 38 мм'], ['Задние диски', '380 × 28 мм'],
          ['Передние суппорты', '6-поршневые'], ['Диски', 'Карбон-керамические']],
      },
    },
  },
  wheels: {
    name: 'Колёса M', category: 'Колёсная система',
    description: 'Разноширокие легкосплавные колёса Competition.',
    source: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coupe_20260824081333213',
    specs: [['Тип', 'M light-alloy'], ['Передние', '19″'], ['Задние', '20″']],
  },
  suspension: {
    name: 'Подвеска Adaptive M', category: 'Шасси',
    description: 'Электронно регулируемые амортизаторы с индивидуальным управлением.',
    source: 'https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-chassis-details.html/1000',
    specs: [['Система', 'Adaptive M'], ['Передняя ось', 'Двухшарнирная'], ['Задняя ось', 'Пятирычажная'], ['Режимы', 'Comfort / Sport / Sport Plus']],
  },
  transmission: {
    name: 'M Steptronic', category: 'Трансмиссия',
    description: 'Автоматическая коробка с настройкой переключений Drivelogic.',
    source: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coupe_20260824081333213',
    specs: [['Тип', 'Автоматическая'], ['Передачи', '8'], ['Управление', 'Drivelogic'], ['Переключение', 'Авто / ручное']],
  },
  exhaust: {
    name: 'Выхлопная система M', category: 'Выхлоп',
    description: 'Двухпоточная система с электрически управляемыми заслонками.',
    source: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coupe_20260824081333213',
    specs: [['Схема', 'Два потока'], ['Насадки', '4'], ['Заслонки', 'Электрические'], ['Управление', 'M Sound Control']],
  },
  steering: {
    name: 'M Servotronic', category: 'Рулевое управление',
    description: 'Электромеханическое рулевое управление с переменным передаточным отношением.',
    source: 'https://www.press.bmwgroup.com/middle-east/article/detail/T0319410EN/the-new-bmw-m3-sedan-and-bmw-m3-competition-sedan-the-new-bmw-m4-coup%C3%A9-and-bmw-m4-competition-coup%C3%A9',
    specs: [['Система', 'M Servotronic'], ['Усилитель', 'Электромеханический'], ['Передаточное отношение', 'Переменное']],
  },
  lights: {
    name: 'Светотехника LED', category: 'Оптика',
    description: 'Светодиодная оптика с доступными вариантами оснащения.',
    source: 'https://newsroom.bmwgroup.com/emea/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coupe_20260824081333213',
    specs: [['Фары', 'LED'], ['Задние фонари', 'LED'], ['Опция', 'Adaptive LED / Laserlight']],
  },
};
