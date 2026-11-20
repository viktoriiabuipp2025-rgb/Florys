/* Florys: інтеграція JS-бібліотек через CDN (лабораторна №10): Swiper, Fancybox, Typed.js */
document.addEventListener("DOMContentLoaded", () => {
  // Користувачам із вимкненою анімацією не запускаємо автоплей і ефект друку
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  // 1. Swiper: слайдер відгуків
  if (typeof Swiper !== "undefined" && document.querySelector(".reviews-swiper")) {
    new Swiper(".reviews-swiper", {
      rewind: true, // відгуків 3, тому замість loop: після останнього повертаємось до першого
      speed: 600, // тривалість переходу, мс (не плутати із затримкою автоплею)
      spaceBetween: 24,
      slidesPerView: 1,
      autoplay: reduceMotion
        ? false
        : {
            delay: 3500, // затримка між слайдами, мс
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          },
      pagination: {
        el: ".reviews-swiper .swiper-pagination",
        clickable: true,
      },
      navigation: {
        nextEl: ".reviews-next",
        prevEl: ".reviews-prev",
      },
      a11y: {
        prevSlideMessage: "Попередній відгук",
        nextSlideMessage: "Наступний відгук",
        paginationBulletMessage: "Перейти до відгуку {{index}}",
      },
      // Адаптивність: кількість слайдів залежить від ширини екрана
      breakpoints: {
        320: { slidesPerView: 1, spaceBetween: 16 },
        768: { slidesPerView: 2, spaceBetween: 20 },
        1024: { slidesPerView: 2, spaceBetween: 24 },
      },
    });
  }

  // 2. Fancybox: карта у великому вікні (посилання з data-fancybox і data-type="iframe")
  if (typeof Fancybox !== "undefined") {
    Fancybox.bind("[data-fancybox='florys-map']", {
      Carousel: { transition: "fade" }, // ефект появи вікна
      Hash: false, // не змінювати адресу сторінки при відкритті вікна
    });
  }

  // 3. Typed.js: ефект друку в hero-секції
  if (typeof Typed !== "undefined" && !reduceMotion && document.getElementById("typed-text")) {
    new Typed("#typed-text", {
      strings: [
        "індивідуальний підбір косметики",
        "тест підтону за хвилину",
        "рум’яна, помади й палетки Flower Knows",
      ],
      typeSpeed: 50,
      backSpeed: 30,
      backDelay: 1800,
      loop: true,
    });
  }
});