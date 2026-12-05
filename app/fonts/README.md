# Bundled fonts

Inter (400/500 normal) and Geist Mono (100–900 normal) are bundled Latin WOFF2
files, downloaded from Google Fonts on 5 December 2026. They preserve the root
layout's existing font families, weights and CSS variable names. Melodrama and
the existing General Sans assets are unchanged.

Sources:

- https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap
- https://fonts.googleapis.com/css2?family=Inter:wght@500&display=swap
- https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&display=swap
- https://github.com/google/fonts/tree/main/ofl/inter
- https://github.com/google/fonts/tree/main/ofl/geistmono

The corresponding SIL Open Font Licenses are retained in inter-OFL.txt and
geistmono-OFL.txt. Keep them with redistributed font files.

Load through next/font/local so development and production builds require no
Google Font stylesheet/font requests. This avoids the Google extensionless URL
parsing failure reported in https://github.com/vercel/next.js/issues/99114.
