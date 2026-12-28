// Düzenleme yalnızca kendi bilgisayarından açılır; tünelden gelen ziyaretçiler sadece izler.
export const isLocal = (h: { get(name: string): string | null }) =>
  /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h.get('host') ?? '') && !h.get('cf-connecting-ip');
