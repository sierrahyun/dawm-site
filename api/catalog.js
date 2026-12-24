// 공개 읽기: 서버 DB에 추가된 제품·성분 (사이트가 정적 데이터에 합쳐서 써요)
const { configured, load } = require('./_store');
module.exports = async (req, res) => {
  // 브라우저는 매번 새로 확인하고, Vercel 엣지만 30초 캐시해요 (추가한 제품이 30초 안에 모두에게 보이도록)
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Vercel-CDN-Cache-Control', 's-maxage=30, stale-while-revalidate=60');
  if (!configured()) return res.status(200).json({ configured: false, products: [], ingredients: [] });
  try {
    const c = await load();
    res.status(200).json({ configured: true, products: c.products, ingredients: c.ingredients, updatedAt: c.updatedAt });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ configured: true, error: 'db', products: [], ingredients: [] });
  }
};
