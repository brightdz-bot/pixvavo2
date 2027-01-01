import towelHolderMainJpg from '../assets/images/towel_holder_main_1794947468150.jpg';
import towelHolderMainWebp from '../assets/images/towel_holder_main_1794947468150.webp';
import towelHolderBathroomJpg from '../assets/images/towel_holder_bathroom_1794947470757.jpg';
import towelHolderBathroomWebp from '../assets/images/towel_holder_bathroom_1794947470757.webp';
import towelHolderKitchenJpg from '../assets/images/towel_holder_kitchen_1794947470776.jpg';
import towelHolderKitchenWebp from '../assets/images/towel_holder_kitchen_1794947470776.webp';
import towelHolderDetailJpg from '../assets/images/towel_holder_detail_1794947471692.jpg';
import towelHolderDetailWebp from '../assets/images/towel_holder_detail_1794947471692.webp';
import organizerShelfHeroJpg from '../assets/images/organizer_shelf_hero_1794947472306.jpg';
import organizerShelfHeroWebp from '../assets/images/organizer_shelf_hero_1794947472306.webp';

export const DEFAULT_ASSETS = {
  towelHolderMain: towelHolderMainJpg,
  towelHolderBathroom: towelHolderBathroomJpg,
  towelHolderKitchen: towelHolderKitchenJpg,
  towelHolderDetail: towelHolderDetailJpg,
  organizerShelfHero: organizerShelfHeroJpg,
  levitatingLampMain: '/assets/products/levitating-lamp-main.jpg',
  levitatingLampDesk: '/assets/products/levitating-lamp-desk.jpg',
  levitatingLampNight: '/assets/products/levitating-lamp-night.jpg',
  levitatingLampDetail: '/assets/products/levitating-lamp-detail.jpg',
  neckMassagerMain: '/assets/products/neck-massager-main.jpg',
  neckMassagerHeads: '/assets/products/neck-massager-heads.jpg',
  neckMassagerControls: '/assets/products/neck-massager-controls.jpg',
  neckMassagerWearing: '/assets/products/neck-massager-wearing.jpg',
  neckMassagerFit: '/assets/products/neck-massager-fit.jpg',
  neckMassagerBox: '/assets/products/neck-massager-box.jpg',
  binfenWalletHero: '/assets/products/binfen-wallet-hero.jpg',
  binfenWalletMagnetic: '/assets/products/binfen-wallet-magnetic.jpg',
  binfenWalletStand: '/assets/products/binfen-wallet-stand.jpg',
  binfenWalletInterior: '/assets/products/binfen-wallet-interior.jpg',
  binfenWalletLeather: '/assets/products/binfen-wallet-leather.jpg',
  binfenWalletGrid: '/assets/products/binfen-wallet-grid.jpg',
  binfenWalletInfographicAr: '/assets/products/binfen-wallet-infographic-ar.jpg',
  wordChallengeBoard: '/assets/products/word-challenge-board.jpg',
  wordChallengeTiles: '/assets/products/word-challenge-tiles.jpg',
  wordChallengeCards: '/assets/products/word-challenge-cards.jpg',
  wordChallengeWorkbook: '/assets/products/word-challenge-workbook.jpg',
  wordChallengePlay: '/assets/products/word-challenge-play.jpg',
  wordChallengeInfographicAr: '/assets/products/word-challenge-infographic-ar.jpg',
  wordChallengeBenefitsAr: '/assets/products/word-challenge-benefits-ar.jpg',
  studioRgbHero: '/assets/products/studio-rgb-light-hero.jpg',
  studioRgbFx: '/assets/products/studio-rgb-light-fx.jpg',
  studioRgbMounting: '/assets/products/studio-rgb-light-mounting.jpg',
  studioRgbCreator: '/assets/products/studio-rgb-light-creator.jpg',
  studioRgbInfographicAr: '/assets/products/studio-rgb-light-infographic-ar.jpg',
  studioRgbUsesAr: '/assets/products/studio-rgb-light-uses-ar.jpg',
  s21FlashlightHero: '/assets/products/s21-flashlight-hero.jpg',
  s21FlashlightBeam: '/assets/products/s21-flashlight-beam.jpg',
  s21FlashlightBody: '/assets/products/s21-flashlight-body.jpg',
  s21FlashlightModes: '/assets/products/s21-flashlight-modes.jpg',
  s21FlashlightTypec: '/assets/products/s21-flashlight-typec.jpg',
  s21FlashlightUv: '/assets/products/s21-flashlight-uv.jpg',
  s21FlashlightInfographicAr: '/assets/products/s21-flashlight-infographic-ar.jpg',
  floatingTeapotHero: '/assets/products/floating-teapot-hero.jpg',
  floatingTeapotZen: '/assets/products/floating-teapot-zen.jpg',
  floatingTeapotLed: '/assets/products/floating-teapot-led.jpg',
  floatingTeapotStudio: '/assets/products/floating-teapot-studio.jpg',
  floatingTeapotGarden: '/assets/products/floating-teapot-garden.jpg',
  floatingTeapotInfographicAr: '/assets/products/floating-teapot-infographic-ar.jpg',
  floatingTeapotUsesAr: '/assets/products/floating-teapot-uses-ar.jpg',
  campingStringLightHero: '/assets/products/camping-string-light-hero.jpg',
  campingStringLightRgb: '/assets/products/camping-string-light-rgb.jpg',
  campingStringLightReel: '/assets/products/camping-string-light-reel.jpg',
  campingStringLightPorts: '/assets/products/camping-string-light-ports.jpg',
  campingStringLightSpotlight: '/assets/products/camping-string-light-spotlight.jpg',
  campingStringLightInfographicAr: '/assets/products/camping-string-light-infographic-ar.jpg',
  campingStringLightUsesAr: '/assets/products/camping-string-light-uses-ar.jpg'
};

/**
 * Maps bundled JPEG asset URLs to their pre-generated WebP counterparts so
 * <picture> serves crisp ~85%-smaller WebP while preserving JPEG fallback.
 */
const LOCAL_WEBP_MAP: Record<string, string> = {
  [towelHolderMainJpg]: towelHolderMainWebp,
  [towelHolderBathroomJpg]: towelHolderBathroomWebp,
  [towelHolderKitchenJpg]: towelHolderKitchenWebp,
  [towelHolderDetailJpg]: towelHolderDetailWebp,
  [organizerShelfHeroJpg]: organizerShelfHeroWebp,
  '/assets/products/levitating-lamp-main.jpg': '/assets/products/levitating-lamp-main.webp',
  '/assets/products/levitating-lamp-desk.jpg': '/assets/products/levitating-lamp-desk.webp',
  '/assets/products/levitating-lamp-night.jpg': '/assets/products/levitating-lamp-night.webp',
  '/assets/products/levitating-lamp-detail.jpg': '/assets/products/levitating-lamp-detail.webp',
  '/assets/products/neck-massager-main.jpg': '/assets/products/neck-massager-main.webp',
  '/assets/products/neck-massager-heads.jpg': '/assets/products/neck-massager-heads.webp',
  '/assets/products/neck-massager-controls.jpg': '/assets/products/neck-massager-controls.webp',
  '/assets/products/neck-massager-wearing.jpg': '/assets/products/neck-massager-wearing.webp',
  '/assets/products/neck-massager-fit.jpg': '/assets/products/neck-massager-fit.webp',
  '/assets/products/neck-massager-box.jpg': '/assets/products/neck-massager-box.webp',
  '/assets/products/binfen-wallet-hero.jpg': '/assets/products/binfen-wallet-hero.webp',
  '/assets/products/binfen-wallet-magnetic.jpg': '/assets/products/binfen-wallet-magnetic.webp',
  '/assets/products/binfen-wallet-stand.jpg': '/assets/products/binfen-wallet-stand.webp',
  '/assets/products/binfen-wallet-interior.jpg': '/assets/products/binfen-wallet-interior.webp',
  '/assets/products/binfen-wallet-leather.jpg': '/assets/products/binfen-wallet-leather.webp',
  '/assets/products/binfen-wallet-grid.jpg': '/assets/products/binfen-wallet-grid.webp',
  '/assets/products/binfen-wallet-infographic-ar.jpg': '/assets/products/binfen-wallet-infographic-ar.webp',
  '/assets/products/word-challenge-board.jpg': '/assets/products/word-challenge-board.webp',
  '/assets/products/word-challenge-tiles.jpg': '/assets/products/word-challenge-tiles.webp',
  '/assets/products/word-challenge-cards.jpg': '/assets/products/word-challenge-cards.webp',
  '/assets/products/word-challenge-workbook.jpg': '/assets/products/word-challenge-workbook.webp',
  '/assets/products/word-challenge-play.jpg': '/assets/products/word-challenge-play.webp',
  '/assets/products/word-challenge-infographic-ar.jpg': '/assets/products/word-challenge-infographic-ar.webp',
  '/assets/products/word-challenge-benefits-ar.jpg': '/assets/products/word-challenge-benefits-ar.webp',
  '/assets/products/studio-rgb-light-hero.jpg': '/assets/products/studio-rgb-light-hero.webp',
  '/assets/products/studio-rgb-light-fx.jpg': '/assets/products/studio-rgb-light-fx.webp',
  '/assets/products/studio-rgb-light-mounting.jpg': '/assets/products/studio-rgb-light-mounting.webp',
  '/assets/products/studio-rgb-light-creator.jpg': '/assets/products/studio-rgb-light-creator.webp',
  '/assets/products/studio-rgb-light-infographic-ar.jpg': '/assets/products/studio-rgb-light-infographic-ar.webp',
  '/assets/products/studio-rgb-light-uses-ar.jpg': '/assets/products/studio-rgb-light-uses-ar.webp',
  '/assets/products/s21-flashlight-hero.jpg': '/assets/products/s21-flashlight-hero.webp',
  '/assets/products/s21-flashlight-beam.jpg': '/assets/products/s21-flashlight-beam.webp',
  '/assets/products/s21-flashlight-body.jpg': '/assets/products/s21-flashlight-body.webp',
  '/assets/products/s21-flashlight-modes.jpg': '/assets/products/s21-flashlight-modes.webp',
  '/assets/products/s21-flashlight-typec.jpg': '/assets/products/s21-flashlight-typec.webp',
  '/assets/products/s21-flashlight-uv.jpg': '/assets/products/s21-flashlight-uv.webp',
  '/assets/products/s21-flashlight-infographic-ar.jpg': '/assets/products/s21-flashlight-infographic-ar.webp',
  '/assets/products/floating-teapot-hero.jpg': '/assets/products/floating-teapot-hero.webp',
  '/assets/products/floating-teapot-zen.jpg': '/assets/products/floating-teapot-zen.webp',
  '/assets/products/floating-teapot-led.jpg': '/assets/products/floating-teapot-led.webp',
  '/assets/products/floating-teapot-studio.jpg': '/assets/products/floating-teapot-studio.webp',
  '/assets/products/floating-teapot-garden.jpg': '/assets/products/floating-teapot-garden.webp',
  '/assets/products/floating-teapot-infographic-ar.jpg': '/assets/products/floating-teapot-infographic-ar.webp',
  '/assets/products/floating-teapot-uses-ar.jpg': '/assets/products/floating-teapot-uses-ar.webp',
  '/assets/products/camping-string-light-hero.jpg': '/assets/products/camping-string-light-hero.webp',
  '/assets/products/camping-string-light-rgb.jpg': '/assets/products/camping-string-light-rgb.webp',
  '/assets/products/camping-string-light-reel.jpg': '/assets/products/camping-string-light-reel.webp',
  '/assets/products/camping-string-light-ports.jpg': '/assets/products/camping-string-light-ports.webp',
  '/assets/products/camping-string-light-spotlight.jpg': '/assets/products/camping-string-light-spotlight.webp',
  '/assets/products/camping-string-light-infographic-ar.jpg': '/assets/products/camping-string-light-infographic-ar.webp',
  '/assets/products/camping-string-light-uses-ar.jpg': '/assets/products/camping-string-light-uses-ar.webp'
};

export function resolveLocalWebpVariant(url: string): string | null {
  if (!url) return null;
  if (LOCAL_WEBP_MAP[url]) return LOCAL_WEBP_MAP[url];
  if (url.startsWith('/assets/products/') && /\.jpe?g$/i.test(url)) {
    return url.replace(/\.jpe?g$/i, '.webp');
  }
  return null;
}
