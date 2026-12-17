export const MAX_HERO_SLIDES = 20;

export function getHeroSlides(hero = {}) {
  if (Array.isArray(hero.slides) && hero.slides.length) return hero.slides;
  return [{
    id: 'banner-1',
    desktop: hero.desktop || '',
    mobile: hero.mobile || '',
    desktopAlt: hero.desktopAlt || '',
    mobileAlt: hero.mobileAlt || '',
    url: hero.url || '',
  }];
}
