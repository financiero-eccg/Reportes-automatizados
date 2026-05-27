# Reportes Financieros Ejecutivos

Panel multi-cliente para generar reportes financieros ejecutivos a partir de hojas de cálculo en Google Drive.

## Requisitos

- Node.js 18+
- Cuenta de Google con acceso a las hojas de cálculo de los clientes
- Google API Key con la API de Google Sheets habilitada

## Configuración inicial

1. Copia el archivo de variables de entorno:

```bash
cp .env.example .env
```

2. Edita `.env` y agrega tu Google API Key:

```
VITE_GOOGLE_API_KEY=tu_api_key_aqui
```

3. Instala las dependencias:

```bash
npm install
```

## Desarrollo — dos terminales

Este proyecto usa dos servidores en paralelo:

### Terminal 1 — App (Vite)

```bash
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173)

### Terminal 2 — Servidor de exportación (Express · puerto 3001)

```bash
npm run server
```

Guarda cada reporte exportado en `clientes/CODIGO_CLIENTE/` automáticamente.

> **Nota:** el servidor de exportación es opcional. Si no está corriendo, el botón "Exportar reporte" sigue funcionando — solo descarga el HTML en el navegador sin guardarlo en carpeta local.

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia la app en modo desarrollo |
| `npm run server` | Inicia el servidor de exportación en el puerto 3001 |
| `npm run build` | Compila la app para producción |
| `npm run build:report` | Compila el visor de reportes standalone |
| `npm run preview` | Previsualiza el build de producción |
| `npm run lint` | Corre ESLint |

## Estructura de carpetas generadas

```
clientes/
└── CODIGO_CLIENTE/
    ├── CODIGO_Enero_2026_reporte.html
    ├── CODIGO_Febrero_2026_reporte.html
    └── ...
```

Cada archivo HTML es completamente standalone — incluye todos los datos, estilos y gráficas embebidas. Se puede abrir sin conexión a internet ni servidor.

## Flujo de uso

1. **Agregar cliente** — ingresa nombre, código y el ID de la hoja de Google Drive
2. **Cargar datos** — el sistema detecta columnas automáticamente y mapea balanza, catálogo y metadatos
3. **Ver reporte** — navega por las secciones: Resumen Ejecutivo, Gastos, Estado de Resultados, Balance, Flujo de Efectivo, Punto de Equilibrio y Recomendaciones
4. **Exportar reporte** — genera un HTML standalone y lo guarda en `clientes/CODIGO/` (requiere `npm run server`)

## Stack

- **React 19** + Vite 8
- **Zustand** — estado global persistido en localStorage
- **Recharts** — gráficas de tendencia, pastel y área
- **Tailwind CSS 4**
- **Express** — servidor local de exportación
- **Google Sheets API** — lectura de datos financieros
