'use strict';
var CT = typeof CT !== 'undefined' ? CT : {};
(function () {
  // Visual building blocks for the low-text UI: icons, degree glyphs, rings, steppers, coach cards.
  const U = CT.ui,
    esc = U.esc;
  const P = {
    pause:
      '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".7" fill="currentColor"/>',
    // treble clef (Bravura outline, same as the Lead Sheets home tile)
    clef: '<path fill="currentColor" stroke="none" transform="translate(7.8 14.8) scale(0.314)" d="M15 -16.6C15 -17.1 15 -17.1 15.3 -17.4C15.9 -18 16.8 -18.8 17.5 -19.6C20.9 -23.3 22.9 -28.1 22.9 -32.6C22.9 -36.1 21.9 -39.5 20.3 -41.9C19.7 -42.8 18.6 -43.9 18.2 -43.9C17.6 -43.9 16.4 -42.9 15.6 -42C12.6 -38.7 11.7 -33.7 11.7 -29.6C11.7 -27.2 12 -24.6 12.2 -23C12.3 -22.5 12.4 -22.4 11.9 -22C9.3 -19.9 6.6 -17.5 4.5 -14.9C1.7 -11.5 0 -7.8 0 -3.5C0 3.5 4.8 10.1 14.6 10.1C15.5 10.1 16.5 10 17.3 9.8C17.8 9.8 17.8 9.7 17.9 10.2C18.4 12.9 19 16.4 19 18.2C19 24.2 15 24.9 12.6 24.9C10.5 24.9 9.4 24.2 9.4 23.7C9.4 23.4 9.8 23.3 10.7 23C12 22.7 13.4 21.6 13.4 19.3C13.4 17.1 12 15.2 9.6 15.2C6.9 15.2 5.3 17.3 5.3 19.8C5.3 22.4 6.8 26.3 12.9 26.3C15.6 26.3 20.8 25.1 20.8 18.3C20.8 16 20 12.2 19.6 9.8C19.5 9.3 19.6 9.3 20.1 9.1C24.2 7.5 26.8 4.1 26.8 -0.4C26.8 -5.6 23.1 -10.1 17.2 -10.1C16.2 -10.1 16.2 -10.1 16 -10.8ZM18.8 -37.7C20.1 -37.7 21.2 -36.6 21.2 -34.4C21.2 -31.7 19.9 -29.1 16.8 -26C16.1 -25.4 15.2 -24.4 14.2 -23.6C14 -23.4 13.8 -23.4 13.7 -24C13.6 -25 13.5 -26.4 13.5 -27.6C13.5 -33.9 16.4 -37.7 18.8 -37.7ZM14.4 -10.5C14.6 -9.7 14.6 -9.8 13.8 -9.5C10.3 -8.3 8 -5.2 8 -1.8C8 1.8 9.9 4.4 12.6 5.3C13 5.4 13.4 5.6 13.7 5.6C14 5.6 14.2 5.4 14.2 5.1C14.2 4.8 13.9 4.7 13.6 4.6C11.9 3.9 10.7 2.2 10.7 0.3C10.7 -2 12.3 -3.7 14.7 -4.4C15.4 -4.5 15.4 -4.5 15.5 -4L17.5 7.9C17.6 8.3 17.6 8.3 17 8.4C16.3 8.6 15.5 8.6 14.7 8.6C7.7 8.6 3.2 4.8 3.2 -0.8C3.2 -3.2 3.6 -6.3 6.9 -10.1C9.3 -12.8 11.2 -14.2 13 -15.8C13.4 -16.1 13.5 -16 13.6 -15.6ZM17.2 -4.1C17.1 -4.6 17.2 -4.7 17.6 -4.7C20.9 -4.4 23.6 -1.7 23.6 1.8C23.6 4.4 22 6.4 19.8 7.5C19.3 7.8 19.2 7.8 19.2 7.3Z"/>',
    // modern phone, blank screen: solid body, thin screen border and notch cut out (evenodd)
    phone:
      '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M8.6 1.5h6.8a2.6 2.6 0 0 1 2.6 2.6v15.8a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 19.9V4.1a2.6 2.6 0 0 1 2.6-2.6zM9 2.8a1.6 1.6 0 0 0-1.6 1.6v15.2a1.6 1.6 0 0 0 1.6 1.6h6a1.6 1.6 0 0 0 1.6-1.6V4.4A1.6 1.6 0 0 0 15 2.8zM9.1 3.5h5.8a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H9.1a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM10.8 4.4h2.4a.5.5 0 0 1 0 1h-2.4a.5.5 0 0 1 0-1z"/>',
    tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5a1.5 1.5 0 0 1 3 0V12a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4 14.5a1.5 1.5 0 0 1 2.4-1.8L9 15"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    micoff:
      '<path d="M15 10V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5"/><path d="M5.5 11a6.5 6.5 0 0 0 10.6 5M18.4 12.5c.1-.5.1-1 .1-1.5M12 17.5V21M4 4l16 16"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/>',
    half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    noclock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4M5 5l14 14"/>',
    band: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 7.7-1.5"/>',
    retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    flame:
      '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.6 3-5.4 3.5-9 2.4 1.5 3.5 3.6 3.5 5.5 1-.6 1.6-1.7 1.8-3 1.9 1.6 4.2 3.8 4.2 6.5 0 3.4-2.6 6-6.5 6z"/>',
    minus: '<path d="M6 12h12"/>',
    plus: '<path d="M6 12h12M12 6v12"/>',
    metro: '<path d="M9 3h6l4 18H5z"/><path d="M12 15l5-8M7.5 15h9"/>',
    sweep:
      '<path d="M4 18l5-6 4 3 7-9"/><circle cx="4" cy="18" r="1.5" fill="currentColor"/><circle cx="20" cy="6" r="1.5" fill="currentColor"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    // electric guitar: solid silhouette of the home tile's traced guitar
    guitar:
      '<path fill="currentColor" stroke="none" transform="translate(-0.8 -0.8) scale(0.128)" d="M49.1 183.8C48.5 183.8 47.5 183.5 46.9 183.3C46.3 183.2 45.6 183 45.4 183C45.2 183 44.7 182.8 44.3 182.6C43.9 182.4 43.3 182.1 42.9 182C42.5 181.9 42.1 181.7 42 181.6C41.9 181.5 41.4 181.2 41 181C40.6 180.8 40 180.5 39.7 180.3C39.3 180 38.8 179.7 38.5 179.5C36.2 177.8 31.6 173.6 27.8 169.5C26.3 167.9 25.9 167.7 25.3 168.4C24.8 169.1 23.7 168.3 23.6 167.1C23.6 166.7 23.7 166.6 24 166.5C24.7 166.4 24.4 165.7 23.1 164.3C21.9 163.1 18.5 158.9 17.7 157.8C16.9 156.7 16.3 156 15.6 155C15.3 154.6 15 154.2 15 154.1C15 154 14.8 153.7 14.6 153.4C14.2 152.9 13 150.6 13 150.3C13 150.1 12.8 149.7 12.6 149.2C12.3 148.8 12.1 148.1 12 147.7C11.9 147.3 11.7 146.6 11.5 146.1C11.3 145.7 11 144.7 10.9 143.9C10.8 143.2 10.6 142.1 10.4 141.4C10 139.6 10.1 137 10.6 135.1C10.8 134.2 11 133.4 11 133.2C11 132.9 12.4 130.1 13 129.2C14.3 127.2 14.7 126.7 16.2 125.2C17.4 123.9 19.3 122.3 20.2 121.8C21.2 121.1 21.8 120.8 22.2 120.4C22.5 120.2 22.8 120 22.9 120C23 120 23.4 119.8 23.7 119.5C24.1 119.2 24.5 119 24.7 119C24.8 119 25.2 118.8 25.5 118.6C25.8 118.4 26.3 118.1 26.6 118C27 117.9 27.5 117.6 27.8 117.4C28.1 117.2 28.5 117 28.6 117C28.8 117 29.4 116.8 29.9 116.5C30.5 116.2 31 116 31.2 116C31.3 116 31.8 115.8 32.2 115.6C32.6 115.4 33.3 115.1 33.8 115C34.2 114.9 35 114.6 35.4 114.4C35.9 114.2 36.4 114 36.6 114C36.7 114 37.4 113.8 38 113.5C38.6 113.2 39.3 113 39.5 113C39.6 113 40.1 112.8 40.6 112.6C41 112.4 41.6 112.1 42 112C42.4 111.9 42.9 111.7 43.2 111.5C43.4 111.3 43.9 111.1 44.2 111C44.6 110.9 45 110.7 45.2 110.6C45.3 110.5 45.8 110.2 46.2 110C50.5 108 55.9 102.8 58 98.6C58.3 98 58.6 97.5 58.7 97.3C58.7 97.2 59.2 96.3 59.7 95.3C60.1 94.4 60.8 93.1 61.1 92.6C61.4 92 61.8 91.3 61.9 91C62.1 90.7 62.3 90.3 62.4 90.2C62.6 90 63 89.3 63.5 88.5C64 87.7 64.4 87 64.5 87C64.6 87 64.8 86.6 65.1 86.2C65.9 85 66.1 84.7 67.1 83.6C69.4 80.9 71.8 78.9 73.8 77.9C74.2 77.7 74.7 77.5 74.7 77.4C74.8 77.3 75.1 77.1 75.4 77.1C75.7 77 76.4 76.8 76.9 76.5C77.8 76.1 78.1 76.1 80 76.1C82.2 76.1 82.8 76.3 83.9 77.5C84.3 77.9 84.5 77.9 84.9 77.5C85.4 77 85.9 77.1 86 77.8C86.1 78.8 85.9 79.1 85.1 79.4C84.6 79.5 84.4 79.7 84.1 80.3C83.8 81.1 82.8 82.5 81.5 83.8C77.6 88 76.5 93.1 78.7 97.2C80.4 100.1 83.7 101.6 85.7 100.2C86.5 99.6 87.5 99.7 87.9 100.6C88.1 100.8 88.3 101 88.5 101.1C88.6 101.1 88.9 101.4 89 101.6C89.1 101.8 89.3 102 89.4 102C89.4 102 90 102.5 90.6 103.1C91.2 103.7 91.7 104.2 91.8 104.2C92.2 104.2 91.8 103.4 90.9 102.6C90.4 102.1 90 101.6 90 101.6C90 101.5 89.5 101 89 100.5C87.6 99.2 87.5 98.6 88.5 97.8C88.9 97.5 89.4 97.2 89.6 97.2C89.7 97.1 89.9 96.9 90 96.6C90.4 95.3 92.4 94.5 92.9 95.5C93.1 95.8 93.2 96 93.3 96C93.4 96 94.2 96.7 95.1 97.6C96.6 99.1 97 99.4 97 99C97 98.8 96.7 98.5 95.4 97.1C95.1 96.8 94.6 96.2 94.2 95.8C93.9 95.3 93.5 95 93.3 94.9C92.4 94.6 93.8 92.2 94.9 92.2C95.2 92.2 95.4 92 95.5 91.7C95.6 91.5 96.1 90.9 96.5 90.4C97.4 89.5 97.4 89.5 98.1 89.6L98.8 89.7L98.7 89.1C98.6 88.2 100.2 86.7 101.2 86.7C101.6 86.7 101.7 86.6 101.8 86C101.9 85.3 102.6 84.6 104.1 83.6C104.6 83.3 105 82.9 105 82.7C105 82.6 105.4 82.2 105.8 81.8C106.2 81.4 106.8 80.9 107 80.6C107.3 80.3 107.6 80.2 107.9 80.2C108.2 80.2 108.4 80 108.6 79.6C108.9 78.9 111 76.9 111.6 76.7C112.2 76.6 112.5 76.4 112.5 76C112.5 75.8 112.9 75.3 113.4 74.8C114 74.3 114.6 73.7 114.8 73.5C115 73.2 115.3 73 115.5 73C115.7 73 116.1 72.6 116.4 72.2C117.5 70.9 119.4 69.2 119.8 69.1C120.1 69.1 120.3 68.9 120.5 68.5C120.9 67.7 123.9 65 124.3 65C124.5 65 124.8 64.8 124.9 64.5C125.1 64.2 125.7 63.5 126.3 62.9C126.9 62.4 127.7 61.7 128 61.4C128.3 61.1 128.7 60.8 128.9 60.8C129.4 60.8 129.8 60.4 129.8 60C129.8 59.8 130 59.5 130.2 59.3C130.4 59.1 131.2 58.3 132 57.6C132.9 56.7 133.6 56.2 134 56.1C134.3 56 134.5 55.8 134.6 55.6C134.8 55 138.3 51.7 139.3 51.2C139.6 51.1 139.8 50.8 139.8 50.7C139.8 50.6 140.4 49.9 141.2 49.2C141.9 48.5 143 47.5 143.5 47C143.9 46.5 144.6 46.1 144.8 46C145.1 45.9 145.4 45.6 145.7 45.2C146.3 44.3 150.2 40.7 150.6 40.7C151.1 40.7 151.5 41 152.8 42.4C153.5 43.1 154.5 44.2 155.1 44.7C155.6 45.3 156 45.8 156 45.8C156 45.9 156.2 46 156.4 46.1C156.7 46.3 156.8 46.5 156.8 46.9C156.8 47.4 156.6 47.7 154.7 49.5C153.5 50.7 152.2 51.8 151.9 52C151.5 52.2 151.2 52.5 151.1 52.7C150.9 53.3 147 57.2 146.3 57.3C145.9 57.4 145.7 57.6 145.5 58.1C145.1 59.2 141.7 62.3 140.9 62.3C140.4 62.3 140.3 62.4 140.3 62.9C140.3 63.5 140.2 63.7 138.6 65.2C137.7 66.1 136.7 67 136.5 67.1C136.2 67.2 135.9 67.6 135.7 67.9C135.2 68.7 132.5 71.2 131.9 71.5C131.5 71.6 131.3 71.9 131.2 72.2C131 72.7 127.7 76 127.4 76C127.3 76 127.1 76.1 127 76.3C126.8 76.8 123.7 80 123.3 80C123.2 80 123 80.2 122.9 80.4C122.8 80.8 120.1 83.4 119.5 83.8C119.2 83.9 119 84.1 119 84.3C119 84.7 116.5 87 115.9 87.1C115.6 87.2 115.4 87.4 115.2 87.9C114.8 88.7 113 90.6 112.4 90.7C112.2 90.8 112 91 111.9 91.2C111.7 91.9 109.6 93.8 109.2 93.8C108.8 93.8 108.7 93.9 108.6 94.3C108.5 95 106.6 96.8 106.1 96.8C105.8 96.8 105.7 97 105.5 97.3C105.3 97.9 103.7 99.7 103.4 99.7C103.3 99.7 103 99.5 102.7 99.4C102.2 99 102 99.2 102.4 99.7C102.5 100 102.7 100.3 102.7 100.4C102.7 100.7 101.5 101.8 100.7 102.2C100.2 102.5 99.9 102.7 99.8 103.1C99.6 103.7 98.6 104.6 97.9 104.9C97.4 105.1 97.2 105.2 97.1 105.6C97 106.2 96.4 106.8 95.6 107.2C95.3 107.4 94.9 107.8 94.7 108.1C94.2 109.2 93.6 109.5 92.9 109.4L92.3 109.3L92.3 110.1C92.3 110.9 91.8 111.5 91.2 111.5C90.6 111.5 90.3 111.7 90.3 112.1C90.3 112.6 89.7 113.3 89 113.6C88.7 113.7 88.4 114 88.3 114.3C88 115 87.6 115.3 87.2 115.3C86.4 115.3 86.4 115.5 86.5 117.2C86.8 120.1 87 120.6 88.7 122.6C90 124.1 91.2 125 92.8 125.8C93.7 126.2 97.2 126.1 97.9 125.6C98.1 125.4 98.7 125.2 99 125.1C99.4 124.9 99.9 124.7 100.1 124.5C100.9 123.9 101.7 123.4 102.6 122.9C103 122.6 103.5 122.3 103.7 122.2C103.9 122.1 104.7 122 105.5 122C106.7 122 106.9 122 107.4 122.5C108.9 123.8 109.2 125.7 108.3 127.9C108.1 128.6 107.8 129.2 107.8 129.3C107.8 129.4 107.7 129.6 107.6 129.7C107.4 129.8 107.2 130.2 107 130.5C106.1 132.2 101.5 136.2 99.5 137.2C99.2 137.3 99 137.4 99 137.5C99 137.6 98.6 137.8 98.2 137.9C97.8 138.1 97.2 138.4 96.9 138.6C96.5 138.8 96.2 139 96 139C95.9 139 95.4 139.2 95.1 139.4C94.7 139.5 94 139.8 93.4 140C87.7 141.7 83.8 145.1 81.2 150.7C81 151.1 80.6 151.8 80.4 152.2C80.2 152.6 80 153.1 80 153.2C80 153.3 79.8 153.9 79.5 154.4C79.2 155 79 155.6 79 155.8C79 155.9 78.8 156.5 78.5 157.1C78.2 157.6 78 158.2 78 158.4C78 158.6 77.8 159.1 77.6 159.5C77.4 159.9 77.1 160.6 77 161C76.9 161.4 76.6 162.1 76.4 162.5C76.2 162.9 76 163.4 76 163.6C76 163.8 75.8 164.2 75.6 164.5C75.4 164.8 75.1 165.4 75 165.7C74.9 166 74.7 166.5 74.5 166.8C74.4 167 74 167.6 73.9 168C73.1 169.5 71.8 171.6 70.6 173.2C70.3 173.5 69.7 174.2 69.3 174.8C68.5 175.8 65.7 178.5 64.8 179.1C64.5 179.3 63.9 179.7 63.6 180C63.2 180.3 62.6 180.7 62.1 180.9C61.7 181.1 61.2 181.4 61 181.5C60.9 181.7 60.5 181.9 60.1 182C59.7 182.1 59.1 182.4 58.7 182.6C58.3 182.8 57.8 183 57.6 183C57.4 183 56.6 183.2 55.7 183.4C54.1 183.9 50.8 184.1 49.1 183.8ZM157.4 45.7C157.2 45.5 156.4 44.6 155.7 43.8C151.4 39.4 151.6 39.8 152.1 38.8C152.4 38.3 152.4 38 152.2 37.3C151.7 35 152 34.4 154.2 33.3C156.1 32.4 156.4 31.5 155 31.2C153.8 30.8 153.8 29.7 155.1 28.8C156.1 28.1 156.6 28 157.3 28.6C157.9 29.1 158 29.5 157.6 30.2C156.8 31.5 157.9 31.5 160.1 30.3C161.1 29.7 161 28.8 159.8 28.8C159.3 28.8 159 28.4 159 27.7C159 26.4 161 25.4 162 26.1C162.7 26.6 162.8 27.2 162.4 27.8C161.7 28.6 162.4 29.4 163.3 28.7C163.8 28.4 163.8 28.3 164.8 27.9C165.6 27.5 165.6 27 164.9 26.7C163.3 25.9 163.5 24.5 165.2 23.6C166.3 23 167.5 23.6 167.3 24.7C167.2 24.9 167.1 25.3 167.1 25.6C166.9 26.5 167.3 26.6 168.4 26.1C170.4 25.1 170.8 24.5 169.6 24C168.4 23.5 168.3 22.5 169.4 21.5C170.8 20.3 172.5 21.2 172 22.9C171.7 23.9 172.5 24.5 173.3 23.7C173.4 23.5 173.8 23.2 174.2 23.1C175.4 22.8 175.4 22.3 173.8 21.2C172.9 20.5 173.4 19.3 174.9 18.7C176.4 18.2 177.2 19 176.8 20.5C176.5 21.7 176.9 21.8 178.5 20.9C179.3 20.6 179.6 20.3 179.7 20C179.9 19.4 179.6 19 179.1 19C178.6 19 178.2 18.5 178.2 17.9C178.2 17.2 179.6 16 180.3 16C181.4 16 182.2 17.1 181.7 17.8C180.9 18.9 181.3 19.1 183.4 18.9C185.8 18.7 186.6 18.9 187.9 20.2C189.8 22.1 190.3 24.2 189.3 26.4C188.7 27.8 187.9 28.6 186.5 29.3C185.5 29.9 185.4 29.9 183.7 29.8C182.4 29.7 181.7 29.6 181.3 29.4C180.7 29.1 180.6 29.1 180.1 29.4C178.8 30.1 176.6 32.9 175 35.7C174.4 36.8 173.7 37.8 172.1 40C171.4 41 169.7 43.1 169.2 43.6C168.7 44.1 168.1 44.1 166.6 43.7C165.9 43.5 165 43.3 164.4 43.3C163.8 43.3 163 43.5 162.4 43.7C161.9 43.9 161.3 44 161.2 44C160.9 44 159.4 44.9 158.6 45.6C158 46.1 157.7 46.1 157.4 45.7Z"/>'
  };
  function I(name, size, cls) {
    return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" width="${size || 22}" height="${size || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;
  }
  // A coloured degree disc: R, 3 (or b3), 5
  function glyph(d, q, size, cls) {
    const lab = CT.degLabel(d, q || 'major');
    return `<span class="gl gl-${d}${cls ? ' ' + cls : ''}" style="--s:${size || 28}px">${esc(lab)}</span>`;
  }
  // Degree order such as R > 3. cur is the active index, done marks earlier ones.
  function seqGlyph(order, q, size, cur) {
    return `<span class="glseq">${order.map((d, i) => (i ? '<span class="glsep">›</span>' : '') + glyph(d, q, size, cur == null ? '' : i < cur ? 'done' : i === cur ? 'cur' : 'next')).join('')}</span>`;
  }
  function ring(frac, size, stroke, color, mark, inner, id) {
    const r = (size - stroke) / 2,
      C = 2 * Math.PI * r,
      off = C * (1 - Math.max(0, Math.min(1, frac)));
    let m = '';
    if (mark != null) {
      const a = -Math.PI / 2 + 2 * Math.PI * mark;
      m = `<circle cx="${(size / 2 + r * Math.cos(a)).toFixed(1)}" cy="${(size / 2 + r * Math.sin(a)).toFixed(1)}" r="${stroke / 2 + 2}" fill="var(--bg)" stroke="var(--text)" stroke-width="2"/>`;
    }
    return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle ${id ? `id="${id}"` : ''} cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color || 'var(--acc)'}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" data-c="${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${m}</svg><div class="in">${inner || ''}</div></div>`;
  }
  function stepper(act, val, label) {
    return `<div class="stepper"><button data-act="${act}" data-dir="-1" aria-label="Fewer ${label}">${I('minus', 20)}</button><div class="v"><b>${val}</b><span>${esc(label.toUpperCase())}</span></div><button data-act="${act}" data-dir="1" aria-label="More ${label}">${I('plus', 20)}</button></div>`;
  }
  function pill(icon, text, cls) {
    return `<span class="ipill${cls ? ' ' + cls : ''}">${icon ? I(icon, 14) : ''}${text}</span>`;
  }

  // Short labels and pictures for each step
  const RUNG_SHORT = { 1: '1 chord', 2: 'I–IV', 3: 'ii–V–I', 4: '4 chords' };
  function stepFace(s, q) {
    if (s.kind === 'task') return { pic: seqGlyph(s.tasks, q, s.tasks.length > 2 ? 22 : 24), label: '' };
    if (s.kind === 'degree')
      return s.degs.length === 1
        ? { pic: glyph(s.degs[0], q, 30), label: 'Play' }
        : { pic: `<span class="glseq tight">${s.degs.map(d => glyph(d, q, 20)).join('')}</span>`, label: 'Any' };
    if (s.kind === 'sweep') return { pic: `<span class="picon">${I('sweep', 26)}</span>`, label: 'Sweep' };
    if (s.kind === 'land') {
      const top = s.plan === 'fixed' ? glyph(s.deg, q, 26) : `<span class="picon">${I(s.plan === 'live' ? 'bolt' : 'metro', 24)}</span>`;
      return { pic: top, label: RUNG_SHORT[s.rung] };
    }
    return { pic: '', label: s.title };
  }

  // ------------------------------------------------------------------ coach cards
  // Example position for pictures: A major, E shape (frets 4 to 8)
  function examplePl() {
    return CT.placement('E', 9, 'major', { limit: 15 });
  }
  function lowestRootFret(pl) {
    const rs = CT.tonesByDeg(pl, 'R').sort((a, b) => a.midi - b.midi);
    return rs.length ? rs[0].f : null;
  }
  function coachBoard(degs, tapDeg) {
    const pl = examplePl();
    if (!pl) return '';
    const dots = [];
    degs.forEach(d =>
      CT.tonesByDeg(pl, d).forEach(t => dots.push({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, 'major') }))
    );
    if (tapDeg) {
      const t = CT.tonesByDeg(pl, tapDeg)[0];
      if (t) dots.push({ s: t.s, f: t.f, kind: 'hint', deg: tapDeg, label: '' });
    }
    return U.boardSVG({ pl, orient: 'v', dots, hlFret: lowestRootFret(pl) });
  }
  function beatsPic(deg, q) {
    return `<div class="beatpic">${[0, 1, 2, 3].map(i => `<i class="${i === 0 ? 'one' : ''}">${i === 0 ? glyph(deg, q, 34) : ''}</i>`).join('')}</div>`;
  }
  function coachPages(s, st) {
    const q = 'major',
      pages = [];
    const pass = (st.accPct || 90) + '%';
    if (s.kind === 'task') {
      const od = s.tasks,
        w = d => CT.degWordPlural(d, q);
      const line = od.length === 1 ? 'Tap all the ' + w(od[0]) : 'All the ' + od.map(w).join(', then ');
      pages.push({
        pic: `<div class="coachseq">${seqGlyph(od, q, 46)}</div><div class="coachboard">${coachBoard(od.slice(0, -1), od[od.length - 1])}</div>`,
        line,
        sub: 'The highlighted fret number is the lowest root.'
      });
      pages.push({
        pic: `<div class="coachchips">${pill('target', pass + ' to pass', 'big')}${pill(timeIcon(st.screenTime), timeLabel(st.screenTime), 'big')}${pill('eye', 'Show = miss', 'big')}</div>`,
        line: 'Pass to unlock the next level'
      });
      return pages;
    }
    const need = st.sessionsNeeded || 2,
      secs = ((st.speedMs + 500) / 1000).toFixed(1) + ' s';
    if (s.kind === 'degree') {
      const d = s.degs.length === 1 ? s.degs[0] : '3';
      pages.push({
        pic: `<div class="coachseq">${s.degs.length === 1 ? glyph(d, q, 72) : `<span class="glseq">${s.degs.map(x => glyph(x, q, 52)).join('')}</span>`}</div><div class="coachstaff">${U.staffCard({ sym: 'A', mark: { deg: d, label: CT.degLabel(d, q) } })}</div>`,
        line: s.degs.length === 1 ? 'Play a ' + CT.degWord(d, q) + ' in the shape' : 'Play the tone that’s called',
        sub: 'The mic listens. Show me reveals it and counts as a miss.'
      });
    } else if (s.kind === 'sweep') {
      pages.push({
        pic: `<div class="coachseq sweep">${I('up', 26)}${['R', 'R', 'R'].map((d, i) => glyph(d, q, 34 + i * 8)).join('')}</div>`,
        line: 'Every note of one degree in the shape, each octave once',
        sub: 'Low to high first, then high to low, then mixed. Exact octaves only.'
      });
    } else if (s.kind === 'land') {
      const d = s.plan === 'fixed' ? s.deg : '3';
      pages.push({
        pic: `<div class="coachseq">${I('band', 40)}</div>${beatsPic(d, q)}`,
        line:
          s.plan === 'fixed'
            ? 'Land the ' + CT.degWord(d, q) + ' on beat 1'
            : s.plan === 'live'
              ? 'Targets appear two beats early. Land them on beat 1'
              : 'Read the target ahead. Land it on beat 1',
        sub: 'Follow the chart. Hit the note as it crosses the green line.'
      });
    }
    pages.push({
      pic: `<div class="coachchips">${pill('target', pass, 'big')}${s.kind === 'land' ? pill('metro', '170 ms', 'big') : pill('clock', secs, 'big')}${pill('mic', 'Mic', 'big')}</div><div class="coachpips">${Array.from({ length: need }, () => '<i></i>').join('')}</div>`,
      line: need + ' passing session' + (need > 1 ? 's in a row' : '') + ' to master it'
    });
    return pages;
  }
  function coachHTML(sh, st) {
    const s = CT.stepDef(sh.k);
    if (!s) return '';
    const pages = coachPages(s, st),
      i = Math.min(sh.page || 0, pages.length - 1),
      pg = pages[i],
      last = i === pages.length - 1;
    const dots = pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    const go = sh.then
      ? last
        ? `<button class="btn primary grow" data-act="coach-go">${I('play', 18)}${sh.then === 'resume' ? 'Back to it' : 'Start'}</button>`
        : `<button class="btn primary grow" data-act="coach-page" data-v="${i + 1}">Next${I('chev', 18)}</button>`
      : last
        ? `<button class="btn primary grow" data-act="close-sheet">Got it</button>`
        : `<button class="btn primary grow" data-act="coach-page" data-v="${i + 1}">Next${I('chev', 18)}</button>`;
    const back =
      i > 0
        ? `<button class="btn" data-act="coach-page" data-v="${i - 1}" aria-label="Back">${I('back', 18)}</button>`
        : sh.then === 'start'
          ? `<button class="btn" data-act="coach-go">Skip</button>`
          : '';
    return `<div class="sheet coach"><div class="row"><div class="grow small caps">${esc(s.title)}</div><button class="xbtn" data-act="${sh.then === 'resume' ? 'coach-go' : 'close-sheet'}" aria-label="Close">${I('x', 20)}</button></div>
      <div class="coachpic">${pg.pic}</div><div class="coachline">${esc(pg.line)}</div>${pg.sub ? `<div class="coachsub">${esc(pg.sub)}</div>` : ''}
      <div class="pager">${dots}</div><div class="row">${back}${go}</div></div>`;
  }

  // ------------------------------------------------------------------ title "how it works" pictures
  // Screen: get a chord, see the shape, tap the tones. Guitar: get a chord, see the shape, play the tones (mic + staff card).
  function howStrip(path) {
    const pl = examplePl();
    if (!pl) return '';
    const hl = lowestRootFret(pl);
    const all = pl.tones.map(t => ({ s: t.s, f: t.f, kind: 'found', deg: t.deg, label: CT.degLabel(t.deg, 'major') }));
    const cell = (n, pic, cap) =>
      `<div class="howc"><div class="howpic">${pic}</div><div class="howcap"><span>${n}</span>${cap}</div></div>`;
    const third =
      path === 'guitar'
        ? cell(
            3,
            `<div class="howplay"><span class="howmic">${I('mic', 26)}</span><span class="glseq">${['R', '3', '5'].map(d => glyph(d, 'major', 22)).join('')}</span></div>`,
            'Play the tones'
          )
        : cell(3, `<div class="howboard">${U.boardSVG({ pl, orient: 'v', dots: all, hlFret: hl })}</div>`, 'Tap the tones');
    return `<div class="howstrip">${cell(1, '<div class="howchord"><b>A</b><span>E shape</span></div>', 'Get a chord')}${cell(2, `<div class="howboard">${U.boardSVG({ pl, orient: 'v', dots: [], hlFret: hl })}</div>`, 'See the shape')}${third}</div>`;
  }
  const legend = () =>
    `<div class="glegend"><span>${glyph('R', 'major', 16)}Root</span><span>${glyph('3', 'major', 16)}3rd</span><span>${glyph('5', 'major', 16)}5th</span></div>`;

  // full-credit time for a screen prompt with n notes, as a short label: n+1 s, n s, n−1 s
  function timeLabel(off) {
    if (off === 'off' || off == null) return 'Untimed';
    off = +off;
    return 'n' + (off > 0 ? '+' + off : off < 0 ? '−' + -off : '') + ' s';
  }
  const timeIcon = off => (off === 'off' || off == null ? 'noclock' : 'clock');
  CT.kit = { timeLabel, timeIcon, I, glyph, seqGlyph, ring, stepper, pill, stepFace, coachHTML, coachPages, howStrip, legend, RUNG_SHORT };
  if (typeof module !== 'undefined') module.exports = CT;
})();
