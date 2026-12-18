# Planer Wnętrz 2D/3D

Aplikacja webowa do projektowania układu mieszkania i aranżacji wnętrz – rysujesz rzut w 2D,
a projekt na bieżąco oglądasz w 3D (z lotu ptaka lub spacerując po mieszkaniu).

## Uruchomienie

```bash
cd planner
npm install
npm run dev      # serwer deweloperski
npm run build    # wersja produkcyjna w katalogu dist/
```

## Funkcje

- **Rzut 2D (SVG)** – pomieszczenia prostokątne i wielokątne (z automatycznymi ścianami), rysowanie ścian
  z przyciąganiem do siatki, końców ścian i kątów, edycja przez przeciąganie końców ścian (połączone ściany
  podążają), wymiary ścian, powierzchnie pomieszczeń, miarka, zoom/przesuwanie, podziałka.
- **Drzwi i okna** – wstawianie kliknięciem na ścianę, przesuwanie wzdłuż ściany, kierunek otwierania, typowe rozmiary.
- **Katalog ~35 mebli** w 6 kategoriach z wyszukiwarką; przeciąganie na rzut, obrót uchwytem lub klawiszami Q/E,
  zmiana rozmiaru, kolorów, blokada pozycji; „magnetyczne” dosuwanie mebli do ścian.
- **Widok 3D (three.js)** – ściany z otworami, ościeżnice, uchylone skrzydła drzwi, szyby, parapety,
  proceduralne modele mebli, tekstury podłóg, cienie, pora dnia (słońce, zmierzch, noc z zapalonymi lampami),
  tryb „niskie ściany”, przeciąganie mebli bezpośrednio w 3D, zrzut ekranu PNG.
- **Tryb spaceru** – pierwszoosobowy (W/A/S/D + mysz) z kolizjami ze ścianami i meblami, przejściem przez drzwi i sufitem.
- **Widoki** 2D, 3D lub obok siebie, z synchronizacją zaznaczenia.
- **Kosztorys** – orientacyjny koszt podłóg (wg materiału i metrażu), malowania, stolarki i wyposażenia.
- **Historia** cofnij/ponów (100 kroków), autozapis w przeglądarce, zapis/odczyt pliku `.planer.json`,
  eksport rzutu do PNG, przykładowe mieszkanie, pomoc ze skrótami klawiszowymi (`?`).

## Technologie

Vite · React 18 · TypeScript (strict) · three.js + @react-three/fiber + drei · zustand + immer · lucide-react.

## Struktura

```
src/
  types.ts            model danych (wymiary w cm)
  store/useStore.ts   stan aplikacji, historia, autozapis
  lib/                geometria, materiały, katalog, szablony, import/eksport
  editor2d/           edytor rzutu: interakcje, przyciąganie, symbole mebli
  viewer3d/           scena 3D: budynek, modele mebli, kamery orbit/spacer
  components/         interfejs: pasek górny, narzędzia, katalog, inspektor, kosztorys
```
