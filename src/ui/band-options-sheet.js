// Backing band pop-up: tempo, feel, instruments, cymbals and comping for each style.
// sh: { type: 'style', where: 'free' | 'settings' | 'session', style }
(function () {
  const sv = (body, vb) => `<svg viewBox="${vb || '0 0 32 32'}" aria-hidden="true">${body}</svg>`;
  const IC = {
    half: sv('<ellipse cx="13" cy="23" rx="5" ry="3.6" transform="rotate(-20 13 23)"/><path d="M17.6 21.6V6"/>'),
    four: sv('<ellipse cx="13" cy="23" rx="5" ry="3.6" transform="rotate(-20 13 23)" class="f"/><path d="M17.6 21.6V6"/>'),
    double: sv(
      '<ellipse cx="9" cy="24" rx="4" ry="3" transform="rotate(-20 9 24)" class="f"/><ellipse cx="22" cy="22" rx="4" ry="3" transform="rotate(-20 22 22)" class="f"/><path d="M12.7 23V8l13-2.5v15"/><path d="M12.7 12l13-2.5" stroke-width="3"/>'
    ),
    drums: sv('<ellipse cx="16" cy="12" rx="10" ry="4"/><path d="M6 12v9c0 2.2 4.5 4 10 4s10-1.8 10-4v-9"/><path d="M9 4l5 6M23 4l-5 6"/>'),
    bass: sv(
      '<path d="M7 12.5a2.2 2.2 0 1 1 1.2 2c.6-5 4.4-8 8.3-8 4.2 0 6.5 3 6.5 6.8 0 6.4-6.4 11-14.5 13.7"/><circle cx="8.6" cy="12.6" r="1.6" class="f"/><circle cx="27" cy="10" r="1.3" class="f"/><circle cx="27" cy="16" r="1.3" class="f"/>'
    ),
    keys: sv(
      '<rect x="3" y="7" width="26" height="18" rx="2"/><path d="M9.5 7v18M16 7v18M22.5 7v18"/><path d="M9.5 7v10M16 7v10M22.5 7v10" stroke-width="3.6"/>'
    ),
    organ: sv(
      '<rect x="3" y="5" width="26" height="9" rx="1.5"/><path d="M5 14v13M27 14v13M3 18h26M9 14v4M13.5 14v4M18.5 14v4M23 14v4"/><path d="M8 9h0M12 9h0M16 9h0M20 9h0M24 9h0" stroke-width="2.6"/>'
    ),
    guitar: sv(
      '<path class="f" style="stroke:none" transform="translate(-0.7 -0.7) scale(0.17)" d="M49.1 183.8C48.5 183.8 47.5 183.5 46.9 183.3C46.3 183.2 45.6 183 45.4 183C45.2 183 44.7 182.8 44.3 182.6C43.9 182.4 43.3 182.1 42.9 182C42.5 181.9 42.1 181.7 42 181.6C41.9 181.5 41.4 181.2 41 181C40.6 180.8 40 180.5 39.7 180.3C39.3 180 38.8 179.7 38.5 179.5C36.2 177.8 31.6 173.6 27.8 169.5C26.3 167.9 25.9 167.7 25.3 168.4C24.8 169.1 23.7 168.3 23.6 167.1C23.6 166.7 23.7 166.6 24 166.5C24.7 166.4 24.4 165.7 23.1 164.3C21.9 163.1 18.5 158.9 17.7 157.8C16.9 156.7 16.3 156 15.6 155C15.3 154.6 15 154.2 15 154.1C15 154 14.8 153.7 14.6 153.4C14.2 152.9 13 150.6 13 150.3C13 150.1 12.8 149.7 12.6 149.2C12.3 148.8 12.1 148.1 12 147.7C11.9 147.3 11.7 146.6 11.5 146.1C11.3 145.7 11 144.7 10.9 143.9C10.8 143.2 10.6 142.1 10.4 141.4C10 139.6 10.1 137 10.6 135.1C10.8 134.2 11 133.4 11 133.2C11 132.9 12.4 130.1 13 129.2C14.3 127.2 14.7 126.7 16.2 125.2C17.4 123.9 19.3 122.3 20.2 121.8C21.2 121.1 21.8 120.8 22.2 120.4C22.5 120.2 22.8 120 22.9 120C23 120 23.4 119.8 23.7 119.5C24.1 119.2 24.5 119 24.7 119C24.8 119 25.2 118.8 25.5 118.6C25.8 118.4 26.3 118.1 26.6 118C27 117.9 27.5 117.6 27.8 117.4C28.1 117.2 28.5 117 28.6 117C28.8 117 29.4 116.8 29.9 116.5C30.5 116.2 31 116 31.2 116C31.3 116 31.8 115.8 32.2 115.6C32.6 115.4 33.3 115.1 33.8 115C34.2 114.9 35 114.6 35.4 114.4C35.9 114.2 36.4 114 36.6 114C36.7 114 37.4 113.8 38 113.5C38.6 113.2 39.3 113 39.5 113C39.6 113 40.1 112.8 40.6 112.6C41 112.4 41.6 112.1 42 112C42.4 111.9 42.9 111.7 43.2 111.5C43.4 111.3 43.9 111.1 44.2 111C44.6 110.9 45 110.7 45.2 110.6C45.3 110.5 45.8 110.2 46.2 110C50.5 108 55.9 102.8 58 98.6C58.3 98 58.6 97.5 58.7 97.3C58.7 97.2 59.2 96.3 59.7 95.3C60.1 94.4 60.8 93.1 61.1 92.6C61.4 92 61.8 91.3 61.9 91C62.1 90.7 62.3 90.3 62.4 90.2C62.6 90 63 89.3 63.5 88.5C64 87.7 64.4 87 64.5 87C64.6 87 64.8 86.6 65.1 86.2C65.9 85 66.1 84.7 67.1 83.6C69.4 80.9 71.8 78.9 73.8 77.9C74.2 77.7 74.7 77.5 74.7 77.4C74.8 77.3 75.1 77.1 75.4 77.1C75.7 77 76.4 76.8 76.9 76.5C77.8 76.1 78.1 76.1 80 76.1C82.2 76.1 82.8 76.3 83.9 77.5C84.3 77.9 84.5 77.9 84.9 77.5C85.4 77 85.9 77.1 86 77.8C86.1 78.8 85.9 79.1 85.1 79.4C84.6 79.5 84.4 79.7 84.1 80.3C83.8 81.1 82.8 82.5 81.5 83.8C77.6 88 76.5 93.1 78.7 97.2C80.4 100.1 83.7 101.6 85.7 100.2C86.5 99.6 87.5 99.7 87.9 100.6C88.1 100.8 88.3 101 88.5 101.1C88.6 101.1 88.9 101.4 89 101.6C89.1 101.8 89.3 102 89.4 102C89.4 102 90 102.5 90.6 103.1C91.2 103.7 91.7 104.2 91.8 104.2C92.2 104.2 91.8 103.4 90.9 102.6C90.4 102.1 90 101.6 90 101.6C90 101.5 89.5 101 89 100.5C87.6 99.2 87.5 98.6 88.5 97.8C88.9 97.5 89.4 97.2 89.6 97.2C89.7 97.1 89.9 96.9 90 96.6C90.4 95.3 92.4 94.5 92.9 95.5C93.1 95.8 93.2 96 93.3 96C93.4 96 94.2 96.7 95.1 97.6C96.6 99.1 97 99.4 97 99C97 98.8 96.7 98.5 95.4 97.1C95.1 96.8 94.6 96.2 94.2 95.8C93.9 95.3 93.5 95 93.3 94.9C92.4 94.6 93.8 92.2 94.9 92.2C95.2 92.2 95.4 92 95.5 91.7C95.6 91.5 96.1 90.9 96.5 90.4C97.4 89.5 97.4 89.5 98.1 89.6L98.8 89.7L98.7 89.1C98.6 88.2 100.2 86.7 101.2 86.7C101.6 86.7 101.7 86.6 101.8 86C101.9 85.3 102.6 84.6 104.1 83.6C104.6 83.3 105 82.9 105 82.7C105 82.6 105.4 82.2 105.8 81.8C106.2 81.4 106.8 80.9 107 80.6C107.3 80.3 107.6 80.2 107.9 80.2C108.2 80.2 108.4 80 108.6 79.6C108.9 78.9 111 76.9 111.6 76.7C112.2 76.6 112.5 76.4 112.5 76C112.5 75.8 112.9 75.3 113.4 74.8C114 74.3 114.6 73.7 114.8 73.5C115 73.2 115.3 73 115.5 73C115.7 73 116.1 72.6 116.4 72.2C117.5 70.9 119.4 69.2 119.8 69.1C120.1 69.1 120.3 68.9 120.5 68.5C120.9 67.7 123.9 65 124.3 65C124.5 65 124.8 64.8 124.9 64.5C125.1 64.2 125.7 63.5 126.3 62.9C126.9 62.4 127.7 61.7 128 61.4C128.3 61.1 128.7 60.8 128.9 60.8C129.4 60.8 129.8 60.4 129.8 60C129.8 59.8 130 59.5 130.2 59.3C130.4 59.1 131.2 58.3 132 57.6C132.9 56.7 133.6 56.2 134 56.1C134.3 56 134.5 55.8 134.6 55.6C134.8 55 138.3 51.7 139.3 51.2C139.6 51.1 139.8 50.8 139.8 50.7C139.8 50.6 140.4 49.9 141.2 49.2C141.9 48.5 143 47.5 143.5 47C143.9 46.5 144.6 46.1 144.8 46C145.1 45.9 145.4 45.6 145.7 45.2C146.3 44.3 150.2 40.7 150.6 40.7C151.1 40.7 151.5 41 152.8 42.4C153.5 43.1 154.5 44.2 155.1 44.7C155.6 45.3 156 45.8 156 45.8C156 45.9 156.2 46 156.4 46.1C156.7 46.3 156.8 46.5 156.8 46.9C156.8 47.4 156.6 47.7 154.7 49.5C153.5 50.7 152.2 51.8 151.9 52C151.5 52.2 151.2 52.5 151.1 52.7C150.9 53.3 147 57.2 146.3 57.3C145.9 57.4 145.7 57.6 145.5 58.1C145.1 59.2 141.7 62.3 140.9 62.3C140.4 62.3 140.3 62.4 140.3 62.9C140.3 63.5 140.2 63.7 138.6 65.2C137.7 66.1 136.7 67 136.5 67.1C136.2 67.2 135.9 67.6 135.7 67.9C135.2 68.7 132.5 71.2 131.9 71.5C131.5 71.6 131.3 71.9 131.2 72.2C131 72.7 127.7 76 127.4 76C127.3 76 127.1 76.1 127 76.3C126.8 76.8 123.7 80 123.3 80C123.2 80 123 80.2 122.9 80.4C122.8 80.8 120.1 83.4 119.5 83.8C119.2 83.9 119 84.1 119 84.3C119 84.7 116.5 87 115.9 87.1C115.6 87.2 115.4 87.4 115.2 87.9C114.8 88.7 113 90.6 112.4 90.7C112.2 90.8 112 91 111.9 91.2C111.7 91.9 109.6 93.8 109.2 93.8C108.8 93.8 108.7 93.9 108.6 94.3C108.5 95 106.6 96.8 106.1 96.8C105.8 96.8 105.7 97 105.5 97.3C105.3 97.9 103.7 99.7 103.4 99.7C103.3 99.7 103 99.5 102.7 99.4C102.2 99 102 99.2 102.4 99.7C102.5 100 102.7 100.3 102.7 100.4C102.7 100.7 101.5 101.8 100.7 102.2C100.2 102.5 99.9 102.7 99.8 103.1C99.6 103.7 98.6 104.6 97.9 104.9C97.4 105.1 97.2 105.2 97.1 105.6C97 106.2 96.4 106.8 95.6 107.2C95.3 107.4 94.9 107.8 94.7 108.1C94.2 109.2 93.6 109.5 92.9 109.4L92.3 109.3L92.3 110.1C92.3 110.9 91.8 111.5 91.2 111.5C90.6 111.5 90.3 111.7 90.3 112.1C90.3 112.6 89.7 113.3 89 113.6C88.7 113.7 88.4 114 88.3 114.3C88 115 87.6 115.3 87.2 115.3C86.4 115.3 86.4 115.5 86.5 117.2C86.8 120.1 87 120.6 88.7 122.6C90 124.1 91.2 125 92.8 125.8C93.7 126.2 97.2 126.1 97.9 125.6C98.1 125.4 98.7 125.2 99 125.1C99.4 124.9 99.9 124.7 100.1 124.5C100.9 123.9 101.7 123.4 102.6 122.9C103 122.6 103.5 122.3 103.7 122.2C103.9 122.1 104.7 122 105.5 122C106.7 122 106.9 122 107.4 122.5C108.9 123.8 109.2 125.7 108.3 127.9C108.1 128.6 107.8 129.2 107.8 129.3C107.8 129.4 107.7 129.6 107.6 129.7C107.4 129.8 107.2 130.2 107 130.5C106.1 132.2 101.5 136.2 99.5 137.2C99.2 137.3 99 137.4 99 137.5C99 137.6 98.6 137.8 98.2 137.9C97.8 138.1 97.2 138.4 96.9 138.6C96.5 138.8 96.2 139 96 139C95.9 139 95.4 139.2 95.1 139.4C94.7 139.5 94 139.8 93.4 140C87.7 141.7 83.8 145.1 81.2 150.7C81 151.1 80.6 151.8 80.4 152.2C80.2 152.6 80 153.1 80 153.2C80 153.3 79.8 153.9 79.5 154.4C79.2 155 79 155.6 79 155.8C79 155.9 78.8 156.5 78.5 157.1C78.2 157.6 78 158.2 78 158.4C78 158.6 77.8 159.1 77.6 159.5C77.4 159.9 77.1 160.6 77 161C76.9 161.4 76.6 162.1 76.4 162.5C76.2 162.9 76 163.4 76 163.6C76 163.8 75.8 164.2 75.6 164.5C75.4 164.8 75.1 165.4 75 165.7C74.9 166 74.7 166.5 74.5 166.8C74.4 167 74 167.6 73.9 168C73.1 169.5 71.8 171.6 70.6 173.2C70.3 173.5 69.7 174.2 69.3 174.8C68.5 175.8 65.7 178.5 64.8 179.1C64.5 179.3 63.9 179.7 63.6 180C63.2 180.3 62.6 180.7 62.1 180.9C61.7 181.1 61.2 181.4 61 181.5C60.9 181.7 60.5 181.9 60.1 182C59.7 182.1 59.1 182.4 58.7 182.6C58.3 182.8 57.8 183 57.6 183C57.4 183 56.6 183.2 55.7 183.4C54.1 183.9 50.8 184.1 49.1 183.8ZM157.4 45.7C157.2 45.5 156.4 44.6 155.7 43.8C151.4 39.4 151.6 39.8 152.1 38.8C152.4 38.3 152.4 38 152.2 37.3C151.7 35 152 34.4 154.2 33.3C156.1 32.4 156.4 31.5 155 31.2C153.8 30.8 153.8 29.7 155.1 28.8C156.1 28.1 156.6 28 157.3 28.6C157.9 29.1 158 29.5 157.6 30.2C156.8 31.5 157.9 31.5 160.1 30.3C161.1 29.7 161 28.8 159.8 28.8C159.3 28.8 159 28.4 159 27.7C159 26.4 161 25.4 162 26.1C162.7 26.6 162.8 27.2 162.4 27.8C161.7 28.6 162.4 29.4 163.3 28.7C163.8 28.4 163.8 28.3 164.8 27.9C165.6 27.5 165.6 27 164.9 26.7C163.3 25.9 163.5 24.5 165.2 23.6C166.3 23 167.5 23.6 167.3 24.7C167.2 24.9 167.1 25.3 167.1 25.6C166.9 26.5 167.3 26.6 168.4 26.1C170.4 25.1 170.8 24.5 169.6 24C168.4 23.5 168.3 22.5 169.4 21.5C170.8 20.3 172.5 21.2 172 22.9C171.7 23.9 172.5 24.5 173.3 23.7C173.4 23.5 173.8 23.2 174.2 23.1C175.4 22.8 175.4 22.3 173.8 21.2C172.9 20.5 173.4 19.3 174.9 18.7C176.4 18.2 177.2 19 176.8 20.5C176.5 21.7 176.9 21.8 178.5 20.9C179.3 20.6 179.6 20.3 179.7 20C179.9 19.4 179.6 19 179.1 19C178.6 19 178.2 18.5 178.2 17.9C178.2 17.2 179.6 16 180.3 16C181.4 16 182.2 17.1 181.7 17.8C180.9 18.9 181.3 19.1 183.4 18.9C185.8 18.7 186.6 18.9 187.9 20.2C189.8 22.1 190.3 24.2 189.3 26.4C188.7 27.8 187.9 28.6 186.5 29.3C185.5 29.9 185.4 29.9 183.7 29.8C182.4 29.7 181.7 29.6 181.3 29.4C180.7 29.1 180.6 29.1 180.1 29.4C178.8 30.1 176.6 32.9 175 35.7C174.4 36.8 173.7 37.8 172.1 40C171.4 41 169.7 43.1 169.2 43.6C168.7 44.1 168.1 44.1 166.6 43.7C165.9 43.5 165 43.3 164.4 43.3C163.8 43.3 163 43.5 162.4 43.7C161.9 43.9 161.3 44 161.2 44C160.9 44 159.4 44.9 158.6 45.6C158 46.1 157.7 46.1 157.4 45.7Z"/>'
    ),
    off: sv('<circle cx="16" cy="16" r="10"/><path d="M9 23L23 9"/>'),
    ride: sv('<ellipse cx="16" cy="13" rx="12" ry="3.5"/><path d="M16 9.5v-2M16 16.5V28M11 28h10"/>'),
    brushes: sv('<path d="M16 29V17"/><path d="M16 17L8 4M16 17l-4-13.5M16 17V3.5M16 17l4-13.5M16 17l8-13"/>'),
    hat: sv(
      '<ellipse cx="16" cy="9" rx="10" ry="2.6"/><ellipse cx="16" cy="13" rx="10" ry="2.6"/><path d="M16 6.4V4M16 15.6V28M11 28h10"/>'
    ),
    hat24: sv(
      '<ellipse cx="16" cy="8" rx="9" ry="2.4"/><ellipse cx="16" cy="11.5" rx="9" ry="2.4"/><path d="M16 14v4"/><text x="16" y="29" text-anchor="middle" font-size="10" font-weight="800" stroke="none" fill="currentColor">2 4</text>'
    ),
    mix: sv(
      '<ellipse cx="11" cy="10" rx="8" ry="2.6"/><path d="M11 12.6V28"/><path d="M22 28V18M22 18l-5-9M22 18l-1.5-10M22 18l1.5-10M22 18l5-9"/>'
    ),
    shaker: sv(
      '<rect x="11" y="4" width="10" height="20" rx="5" transform="rotate(20 16 14)"/><path d="M8 26l2-1M24 6l-1.6 1.2M6 20l2 .3M26 10l-1.8.6"/>'
    ),
    play: sv('<path d="M10 7l15 9-15 9z" class="f"/>'),
    stop: sv('<rect x="9" y="9" width="14" height="14" rx="2" class="f"/>'),
    reset: sv('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
    close: sv('<path d="M8 8l16 16M24 8L8 24"/>'),
    gear: sv(
      '<path d="M5 9h13M24 9h3M5 23h3M14 23h13"/><circle cx="21" cy="9" r="3"/><circle cx="11" cy="23" r="3"/><path d="M5 16h7M18 16h9"/><circle cx="15" cy="16" r="3"/>'
    )
  };
  const FEELS = [
    ['half', 'Half'],
    ['four', 'Four'],
    ['double', 'Double']
  ];
  const COMPS = [
    ['keys', 'Keys'],
    ['guitar', 'Guitar'],
    ['none', 'Off']
  ];
  const hasBass = S => !S.stage || !!S.bass;
  const CYM_ICON = { auto: 'mix', ride: 'ride', brushes: 'brushes', hat24: 'hat24', hat: 'hat', shaker: 'shaker', none: 'off' };
  const tile = (act, attrs, icon, label, on, cls) =>
    `<button class="so-tile${on ? ' on' : ''}${cls || ''}" data-act="${act}" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${IC[icon]}<span>${label}</span></button>`;

  // time signature of what the pop-up is for: { choice, M }. A song (sh.song) has its own choice and falls back
  // to its chart; everything else uses the drill setting.
  const songOf = sh => (sh && sh.song && CT.songs && CT.songs.get(sh.song)) || null;
  function meterOf(sh) {
    const song = songOf(sh);
    const style = sh && sh.style;
    if (!song) return { choice: CT.meterChosen(CT.meterSetting(), style), M: CT.meterFor(null, null, style) };
    const r = CT.songs.resolveBars(CT.songs.parseChart(song.music))[0];
    const m = CT.songs.playMeter(song);
    return { choice: CT.meterChosen(m, style), M: CT.meterFor(r ? r.ts : '44', m, style) };
  }

  // the styles as buttons under their headings. button(style) draws one, wrap is the class of the box around them.
  function styleMenu(button, wrap) {
    const groups = {};
    Object.values(CT.STYLES).forEach(s => (groups[s.group] = groups[s.group] || []).push(s));
    return Object.keys(groups)
      .map(g => `<div class="so-lab">${g}</div><div class="${wrap || 'so-styles'}">${groups[g].map(button).join('')}</div>`)
      .join('');
  }
  // the chord instruments of a style that are switched on: [volume option, name]
  function playersOn(S, o) {
    return S.players.map((p, i) => [i ? 'vComp2' : 'vComp', p.name, i ? 'second' : 'first', p.icon]).filter(p => o[p[2]]);
  }

  function html(sh, api) {
    const id = sh.style,
      S = CT.STYLES[id],
      o = CT.styleOpts(id),
      keysName = S.jazz ? 'Piano' : 'Keys',
      playing = api.demoOn();
    let h = `<div class="sheet so"><div class="so-head"><h3>${S.name}</h3><button class="iconbtn${playing ? ' on' : ''}" data-act="so-play" aria-label="${playing ? 'Stop preview' : 'Preview'}">${IC[playing ? 'stop' : 'play']}</button><button class="iconbtn" data-act="close-sheet" aria-label="Close">${IC.close}</button></div>`;
    if (sh.where !== 'session')
      h += styleMenu(
        s =>
          `<button class="so-st${s.id === id ? ' on' : ''}" data-act="so-style" data-v="${s.id}">${s.name}${CT.styleOptsChanged(s.id) || CT.styleOpts(s.id).bpm != null ? '<i></i>' : ''}</button>`
      );
    if (sh.where === 'free' || sh.liveTempo) {
      const def = api.defaultBpm(id),
        bpm = o.bpm || def,
        lo = Math.max(30, def - 100),
        hi = def + 100;
      h += `<div class="so-lab">Tempo</div><div class="so-tempo"><button class="iconbtn" data-act="so-bpm-step" data-v="-1" aria-label="Slower">−</button><input class="so-bpm" type="number" inputmode="numeric" data-act="so-bpm-box" min="30" max="320" value="${bpm}" aria-label="Tempo in bpm"><span class="small">bpm</span><button class="iconbtn" data-act="so-bpm-step" data-v="1" aria-label="Faster">+</button>
        <button class="so-reset${o.bpm != null && o.bpm !== def ? '' : ' hide'}" data-act="so-bpm-reset" aria-label="Back to ${def} bpm">${IC.reset}<span>${def}</span></button></div>
        <input type="range" data-act="so-bpm" min="${lo}" max="${hi}" step="1" value="${Math.min(hi, Math.max(lo, bpm))}">`;
    }
    const feels = FEELS.filter(f => !S.feels || S.feels.includes(f[0]));
    if (feels.length)
      h += `<div class="so-lab">Feel</div><div class="so-tiles c3">${feels.map(f => tile('so-set', `data-k="feel" data-v="${f[0]}"`, f[0], f[1], o.feel === f[0])).join('')}</div>`;
    // shuffle: a switch; when it is on, the amount slider shows under it. Meters in eighths have no
    // shuffle, so there the switch shows off and can't be turned on.
    const { choice: ms, M } = meterOf(sh),
      noShuf = M.unit === 8,
      shufOn = o.shuffle && !noShuf && !S.noShuffle;
    if (!S.noShuffle)
      h += `<div class="switch so-shuf${noShuf ? ' dis' : ''}" data-act="${noShuf ? 'so-noop' : 'so-shuf'}" aria-disabled="${noShuf}"><div>Shuffle</div><div class="tg${shufOn ? ' on' : ''}"></div></div>`;
    if (shufOn)
      h += `<label class="so-vol so-shufamt"><span>Light</span><input type="range" data-act="so-shuf-amt" min="0.05" max="1" step="0.05" value="${o.shufAmt}" aria-label="Shuffle amount"><b>Heavy</b></label>`;
    // arpeggios: same pattern, a switch and then a slider with four stops
    if (CT.ARP_STYLES.indexOf(id) >= 0) {
      const aOn = o.arp === 'on';
      h += `<div class="switch so-shuf" data-act="so-arp"><div>Arpeggios</div><div class="tg${aOn ? ' on' : ''}"></div></div>`;
      if (aOn)
        h += `<label class="so-vol so-shufamt"><span>Less</span><input type="range" data-act="so-arp-amt" min="0.05" max="1" step="0.05" value="${o.arpAmt}" aria-label="How often the comping is arpeggios"><b>Always</b></label>`;
    }
    const part = (k, icon, name) => tile('so-tog', `data-k="${k}"`, icon, name, o[k], o[k] ? '' : ' x'),
      band = [
        !S.noDrums && part('drums', 'drums', S.id === 'click' ? 'Click' : 'Drums'),
        hasBass(S) && part('bass', 'bass', 'Bass'),
        ...(S.stage ? S.players.map((p, i) => part(i ? 'second' : 'first', p.icon, p.name)) : [])
      ].filter(Boolean),
      on = S.stage ? playersOn(S, o) : [];
    h += `<div class="so-lab">Band</div><div class="so-tiles c${band.length > 3 ? 4 : 3}">${band.join('')}</div>`;
    if (!S.stage)
      h += `<div class="so-lab">Comping</div><div class="so-tiles c3">${COMPS.filter(c => !S.comps || S.comps.includes(c[0]))
        .map(c =>
          tile(
            'so-set',
            `data-k="comp" data-v="${c[0]}"`,
            c[0] === 'none' ? 'off' : c[0],
            c[0] === 'keys' ? keysName : c[1],
            o.comp === c[0]
          )
        )
        .join('')}</div>`;
    else if (on.length && !S.noBusy) {
      h += `<div class="so-lab">Comping</div>`;
      // two chord instruments: which one the slider makes busier
      if (on.length > 1)
        h += `<div class="so-styles">${on
          .map(p => [p[2], p[1]])
          .concat([['both', 'Both']])
          .map(
            ([k, name]) =>
              `<button class="so-st${o.busyOn === k ? ' on' : ''}" data-act="so-set" data-k="busyOn" data-v="${k}">${name}</button>`
          )
          .join('')}</div>`;
    }
    if (o.comp !== 'none' && !S.noBusy)
      h += `<label class="so-vol so-shufamt so-compamt"><span>Sparse</span><input type="range" data-act="so-comp-amt" min="0" max="1" step="0.05" value="${o.compAmt}" aria-label="How busy the comping is"><b>Busy</b></label>`;
    // the synthesized instruments, for the parts that play recordings in this style
    const midi = CT.midiParts(id);
    if (midi.length)
      h += `<div class="so-lab">MIDI sounds</div><div class="so-tiles c3">${midi.map(([k, icon, lab]) => tile('so-tog', `data-k="${k}"`, icon, lab, o[k])).join('')}</div>`;
    const cy = CT.CYMBALS[id];
    if (cy.length > 1)
      h += `<div class="so-lab">${S.jazz ? 'Cymbals' : 'Timekeeping'}</div><div class="so-tiles c${Math.max(3, cy.length)}${o.drums ? '' : ' dim'}">${cy.map(c => tile('so-set', `data-k="cymbal" data-v="${c[0]}"`, CYM_ICON[c[0]], c[1], o.cymbal === c[0])).join('')}</div>`;
    const MIX = [['vDrums', 'Drums'], ['vBass', 'Bass'], ...(S.stage ? on : [['vComp', o.comp === 'guitar' ? 'Guitar' : keysName]])].filter(
      m => !(S.noDrums && m[0] === 'vDrums') && !(!hasBass(S) && m[0] === 'vBass')
    );
    h += `<div class="so-lab">Mix</div><div class="so-mix">${MIX.map(([k, lab]) => `<label class="so-vol"><span>${lab}</span><input type="range" data-act="so-vol" data-k="${k}" min="0" max="1.5" step="0.05" value="${o[k]}" aria-label="${lab} volume"><b>${Math.round(o[k] * 100)}%</b></label>`).join('')}</div>`;
    // time signature for playback: Auto plays a song as written and drills in 4/4
    h += `<div class="so-lab so-labrow"><span>Time signature</span><button class="so-reset${ms === 'auto' ? ' hide' : ''}" data-act="so-meter" data-v="auto" aria-label="Back to Auto">${IC.reset}<span>Auto</span></button></div>
      <div class="so-meters">${['auto']
        .concat(CT.metersOf(id))
        .map(m => `<button class="so-st${ms === m ? ' on' : ''}" data-act="so-meter" data-v="${m}">${m === 'auto' ? 'Auto' : m}</button>`)
        .join('')}</div>`;
    const ci = !window.A || !A.settings || A.settings.countIn !== false;
    h += `<div class="switch so-countin" data-act="so-countin"><div><div>Count-in</div><div class="small">A bar of clicks before the band starts</div></div><div class="tg${ci ? ' on' : ''}"></div></div>`;
    h += `<button class="btn block ghost so-restore" data-act="so-restore" ${CT.styleOptsChanged(id) ? '' : 'disabled'}>${IC.reset}Restore ${S.name} defaults</button></div>`;
    return h;
  }

  // returns true when the click was handled
  function click(act, el, api) {
    const sh = api.sheet();
    if (!sh || sh.type !== 'style') return false;
    const id = sh.style,
      d = el.dataset;
    if (act === 'so-style') {
      sh.style = d.v;
      api.setStyle(d.v);
      if (api.demoOn()) {
        api.demo(false);
        api.demo(true);
      }
    } else if (act === 'so-set') {
      CT.setStyleOpt(id, d.k, d.v);
      if ((d.k === 'comp' || d.k === 'cymbal') && api.warmBand) api.warmBand();
    } else if (act === 'so-tog') {
      CT.setStyleOpt(id, d.k, !CT.styleOpts(id)[d.k]);
      if (/^midi|^first|^second/.test(d.k) && api.warmBand) api.warmBand();
    } else if (act === 'so-restore') CT.resetStyleOpts(id);
    else if (act === 'so-bpm-reset') {
      CT.resetStyleTempo(id);
      api.tempoChanged();
    } else if (act === 'so-bpm-step') return setBpm((CT.styleOpts(id).bpm || api.defaultBpm(id)) + Number(d.v), api, true);
    else if (act === 'so-play') api.demo(!api.demoOn());
    else if (act === 'so-shuf') CT.setStyleOpt(id, 'shuffle', !CT.styleOpts(id).shuffle);
    else if (act === 'so-noop') return true;
    else if (act === 'so-arp') {
      CT.setStyleOpt(id, 'arp', CT.styleOpts(id).arp === 'on' ? 'off' : 'on');
    } else if (act === 'so-meter') {
      const song = songOf(sh);
      if (song)
        CT.songs.trial.set(song, 'meter', d.v === 'auto' ? '' : d.v); // saved from Song details
      else {
        A.settings.meter = d.v;
        CT.saveSettings(A.settings);
      }
      if (api.meterChanged) api.meterChanged();
    } else if (act === 'so-countin') {
      A.settings.countIn = A.settings.countIn === false;
      CT.saveSettings(A.settings);
    } else return false;
    api.redraw();
    return true;
  }
  function setBpm(v, api, redraw) {
    const sh = api.sheet();
    if (!sh || !isFinite(v)) return true;
    const id = sh.style,
      def = api.defaultBpm(id);
    v = Math.round(Math.max(30, Math.min(320, v)));
    if (v === def) CT.resetStyleTempo(id);
    else CT.setStyleOpt(id, 'bpm', v);
    api.tempoChanged();
    if (redraw) api.redraw();
    else {
      const bx = document.querySelector('[data-act="so-bpm-box"]'),
        sl = document.querySelector('[data-act="so-bpm"]'),
        rs = document.querySelector('[data-act="so-bpm-reset"]');
      if (bx && document.activeElement !== bx) bx.value = v;
      if (sl && document.activeElement !== sl) sl.value = v;
      if (rs) rs.classList.toggle('hide', v === def);
    }
    return true;
  }
  function input(el, api) {
    if (el.dataset.act === 'so-bpm') return setBpm(parseFloat(el.value), api, false);
    if (el.dataset.act === 'so-shuf-amt') {
      const sh = api.sheet();
      if (!sh) return true;
      const v = Math.round(parseFloat(el.value) * 20) / 20,
        o = CT.styleOpts(sh.style);
      CT.setStyleOpt(sh.style, 'shufAmt', v);
      // moving the slider switches shuffle on
      if (!o.shuffle) {
        CT.setStyleOpt(sh.style, 'shuffle', true);
        const tg = document.querySelector('.so-shuf .tg');
        if (tg) tg.classList.add('on');
      }
      const sm = document.querySelector('.so-shuf .small');
      if (sm) sm.textContent = Math.round(v * 100) + '%';
      const rs = document.querySelector('[data-act="so-restore"]');
      if (rs) rs.disabled = !CT.styleOptsChanged(sh.style);
      return true;
    }
    if (el.dataset.act === 'so-arp-amt' || el.dataset.act === 'so-comp-amt') {
      const sh = api.sheet();
      if (!sh) return true;
      CT.setStyleOpt(sh.style, el.dataset.act === 'so-arp-amt' ? 'arpAmt' : 'compAmt', Math.round(parseFloat(el.value) * 20) / 20);
      const rs = document.querySelector('[data-act="so-restore"]');
      if (rs) rs.disabled = !CT.styleOptsChanged(sh.style);
      return true;
    }
    if (el.dataset.act === 'so-vol') {
      const sh = api.sheet();
      if (!sh) return true;
      const v = Math.round(parseFloat(el.value) * 20) / 20;
      CT.setStyleOpt(sh.style, el.dataset.k, v);
      const b = el.parentNode.querySelector('b');
      if (b) b.textContent = Math.round(v * 100) + '%';
      const rs = document.querySelector('[data-act="so-restore"]');
      if (rs) rs.disabled = !CT.styleOptsChanged(sh.style);
      if (api.mixChanged) api.mixChanged();
      return true;
    }
    return false;
  }
  function change(el, api) {
    if (el.dataset.act === 'so-bpm-box') return setBpm(parseFloat(el.value), api, true);

    return false;
  }
  // compact summary for the Free page: icons for the current setup, tap to open the pop-up
  function summary(id, bpm, songId) {
    const o = CT.styleOpts(id);
    const parts = [IC[o.feel]];
    if (o.drums && !CT.STYLES[id].noDrums) parts.push(IC.drums);
    if (o.bass && hasBass(CT.STYLES[id])) parts.push(IC.bass);
    if (CT.STYLES[id].stage) playersOn(CT.STYLES[id], o).forEach(p => parts.push(IC[p[3]]));
    else if (o.comp !== 'none') parts.push(IC[o.comp]);
    const ms = meterOf({ song: songId, style: id }).choice;
    return `<button class="so-sum" data-act="style-opts">${bpm ? `<b>${bpm}</b><span class="small">bpm</span>` : ''}${ms !== 'auto' ? `<b class="so-sum-m">${ms}</b>` : ''}<span class="so-ics">${parts.join('')}</span><span class="so-gear">${IC.gear}</span></button>`;
  }

  CT.styleUI = { html, styleMenu, click, input, change, summary, meterOf, IC };
})();
