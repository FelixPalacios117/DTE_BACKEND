/** Evita cargar pdfkit/fontkit (ESM) al levantar AppModule en e2e. */
jest.mock('pdfkit', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    on: jest.fn().mockReturnThis(),
    pipe: jest.fn().mockReturnThis(),
    end: jest.fn(),
    fontSize: jest.fn().mockReturnThis(),
    text: jest.fn().mockReturnThis(),
    moveDown: jest.fn().mockReturnThis(),
    image: jest.fn().mockReturnThis(),
  })),
}));
