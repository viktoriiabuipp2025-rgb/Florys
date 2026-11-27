// Відтінки: у товару додайте масив "shades" (від 2 відтінків). Кожен відтінок:
// { id, name, hex (колір кружечка), img (фото відтінку), inStock, undertones }.
// Товар p3 нижче має ТЕСТОВІ відтінки: замініть їх своїми. Без "shades" кружечків не буде.
window.FLORYS = {
  tones: {
    cool: "Холодний",
    warm: "Теплий",
    neutral: "Нейтральний",
    olive: "Оливковий",
  },
  cats: {
    lips: "Губи",
    eyes: "Очі",
    face: "Обличчя",
    accessories: "Аксесуари",
    perfume: "Парфуми",
    sets: "Набори",
  },
  collections: [
    {
      slug: "collection-1",
      name: "Little Angel",
      img: "assets/images/littleangel.webp",
    },
    {
      slug: "collection-2",
      name: "Bunny Garden",
      img: "assets/images/bungard.webp",
    },
    {
      slug: "collection-3",
      name: "Swan Ballet",
      img: "assets/images/sbmain.jpg",
    },
    {
      slug: "collection-4",
      name: "Snow Ballet",
      img: "assets/images/swan.webp",
    },
    {
      slug: "collection-5",
      name: "The Sweetie Bear",
      img: "assets/images/swan.webp",
    },
    {
      slug: "collection-6",
      name: "Knight Unicorn",
      img: "assets/images/kumain.webp",
    },
  ],
  products: [
    {
      id: "p1",
      name: "Рум'яна The Sweetie Bear",
      price: 820,
      inStock: true,
      finish: "Матовий",
      img: "assets/images/bg.blsh.webp",
      category: "face",
      collection: "collection-5",
      shades: [
        {
          id: "p1-1",
          name: "Відтінок 01 Shimmer Souffle",
          hex: "#EBA4A1",
          img: "assets/images/blsh.tsb.01.webp",
          inStock: true,
          undertones: ["neutral", "warm"],
        },
        {
          id: "p1-2",
          name: "Відтінок 02 Garden Picnic",
          hex: "#F2C2B1",
          img: "assets/images/blsh.tsb.02.webp",
          inStock: true,
          undertones: ["cool"],
        },
        {
          id: "p1-3",
          name: "Відтінок 03 Rose Chanson",
          hex: "#E9B1AE",
          img: "assets/images/blsh.tsb.03.webp",
          inStock: true,
          undertones: ["cool", "neutral"],
        },
        {
          id: "p1-4",
          name: "Відтінок 4 Berry Parfait",
          hex: "#FDA3C1",
          img: "assets/images/blsh.tsb.04.webp",
          inStock: true,
          undertones: ["cool", "neutral"],
        },
        {
          id: "p1-5",
          name: "Відтінок 05 Bear Biscuit",
          hex: "#E39C93",
          img: "assets/images/blsh.tsb.05.webp",
          inStock: true,
          undertones: ["warm"],
        },
      ],
    },
    {
      id: "p2",
      name: "Помада The Sweetie Bear",
      price: 680,
      finish: "Глянцевий",
      undertones: [],
      img: "assets/images/tsb.lg.webp",
      inStock: true,
      category: "lips",
      collection: "collection-5",
    },
    {
      id: "p3",
      name: "Палетка тіней Swan Ballet",
      price: 1150,
      finish: "Матовий",
      undertones: [],
      img: "assets/images/sb.eye.webp",
      inStock: true,
      category: "eyes",
      collection: "collection-3",
      shades: [
        {
          id: "p3-1",
          name: "Відтінок 1 White Swan",
          hex: "#f9dbdb",
          img: "assets/images/sb.eye.webp",
          inStock: true,
          undertones: [],
        },
        {
          id: "p3-2",
          name: "Відтінок 2 Black Swan",
          hex: "#000000",
          img: "assets/images/la01.webp",
          inStock: true,
          undertones: [],
        },
        {
          id: "p3-3",
          name: "Відтінок 3 Pink Swan",
          hex: "#f9b7ef",
          img: "assets/images/bg.blsh.webp",
          inStock: true,
          undertones: [],
        },
      ],
    },
    {
      id: "p4",
      name: "Помада для губ Little Angel",
      price: 710,
      finish: "Матовий",
      undertones: [],
      img: "assets/images/la.lp.webp",
      inStock: true,
      category: "lips",
      collection: "collection-1",
      shades: [
        {
          id: "p4-1",
          name: "Відтінок 01", // ЗАМІНИ: впиши назву відтінку 01
          hex: "#E4B0A0",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 01
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 01 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-2",
          name: "Відтінок 02", // ЗАМІНИ: впиши назву відтінку 02
          hex: "#E2A49D",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 02
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 02 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-3",
          name: "Відтінок 03", // ЗАМІНИ: впиши назву відтінку 03
          hex: "#C87173",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 03
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 03 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-4",
          name: "Відтінок 04", // ЗАМІНИ: впиши назву відтінку 04
          hex: "#E9ABAC",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 04
          swatch: "assets/images/la.lp.swo  .webp", // ЗАМІНИ: фото свочів відтінку 04 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-5",
          name: "Відтінок 05", // ЗАМІНИ: впиши назву відтінку 05
          hex: "#D17180",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 05
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 05 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-6",
          name: "Відтінок 06", // ЗАМІНИ: впиши назву відтінку 06
          hex: "#D9948F",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 06
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 06 (друге фото альбому)
          inStock: true,
          undertones: ["cool", "neutral", "warm"],
        },
        {
          id: "p4-7",
          name: "Відтінок 07", // ЗАМІНИ: впиши назву відтінку 07
          hex: "#C3796D",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 07
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 07 (друге фото альбому)
          inStock: true,
          undertones: ["cool", "neutral", "warm"],
        },
        {
          id: "p4-8",
          name: "Відтінок 08", // ЗАМІНИ: впиши назву відтінку 08
          hex: "#995756",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 08
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 08 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
        {
          id: "p4-9",
          name: "Відтінок 09", // ЗАМІНИ: впиши назву відтінку 09
          hex: "#7D4B48",
          img: "assets/images/la.lp.webp", // ЗАМІНИ: основне фото відтінку 09
          swatch: "assets/images/la.lp.swo.webp", // ЗАМІНИ: фото свочів відтінку 09 (друге фото альбому)
          inStock: true,
          undertones: [],
        },
      ],
    },
    {
      id: "p5",
      name: "Палетка тіней Little Angel",
      price: 1250,
      finish: "Матовий",
      undertones: [],
      img: "assets/images/la01.webp",
      inStock: true,
      category: "eyes",
      collection: "collection-1",
      shades: [
        {
          id: "p5-1",
          name: "Відтінок 01 Edens Angel",
          hex: "#f9d6c2",
          img: "assets/images/plt.la.01.webp",
          swatch: "assets/images/pl.la.swo.01.webp", // ЗАМІНИ: фото свочів відтінку 01 (друге фото альбому)
          inStock: true,
          undertones: ["neutral", "warm", "cool", "olive"],
        },
        {
          id: "p5-2",
          name: "Відтінок 02 Weeping Angel",
          hex: "#000000",
          img: "assets/images/plt.la.02.webp",
          swatch: "assets/images/pl.la.swo.02.webp", // ЗАМІНИ: фото свочів відтінку 02 (друге фото альбому)
          inStock: true,
          undertones: ["cool", "neutral", "warm", "olive"],
        },
      ],
    },
    {
      id: "p6",
      name: "Кісточка для макіяжу",
      price: 580,
      finish: "",
      undertones: [],
      img: "assets/images/brush.webp",
      inStock: true,
      category: "accessories",
      collection: "collection-6",
    },
  ],
};