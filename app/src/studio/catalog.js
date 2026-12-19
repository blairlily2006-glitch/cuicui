export const categories = ['甜品','水果','动物'];
const row = (name, parts, colors, variants) => ({
  name, parts:parts.split(' '), colors:colors.split(' ').map(c=>'#'+c), variants:variants.split(' ')
});
export const catalog = {
  toast:row('吐司','面包 吐司边 黄油','ffdf9e ec9045 ffc42e','方形 圆角'),
  chocolate:row('巧克力','巧克力 夹心','945437 ffd7bc','方砖 长板'),
  tart:row('蛋挞','挞皮 蛋液 焦糖','ea9950 ffd664 d98632','经典 迷你厚挞'),
  pop:row('雪糕','雪糕 淋酱 木棒','ff99b6 fff2cb e4a96e','圆头 方头'),
  orange:row('橘子','果皮 叶片 果梗','ff9825 80bf56 916139','圆润 扁圆'),
  strawberry:row('草莓','果肉 叶片 草莓籽','ff5974 81bd53 fff1a5','甜心 圆润'),
  melon:row('西瓜','果肉 瓜皮 瓜籽','ff716c 60ba73 583737','三角 圆切'),
  avocado:row('牛油果','果肉 果皮 果核','e1ec84 609c50 a75c37','梨形 圆形'),
  paw:row('小熊爪','爪子 肉垫','f7d0a3 fe94a9','圆掌 宽掌'),
  bunny:row('兔子','脸颊 耳芯 鼻子','fff9ea ffa2b5 df7286','长耳 短耳'),
  penguin:row('企鹅','身体 肚皮 鸟喙','526584 fff8df ffad37','圆滚滚 长身'),
  frog:row('青蛙','身体 肚皮 花朵','99d875 eaf8ab fffaf1','圆脸 宽脸')
};
export const ids = Object.keys(catalog);
export const members = n => ids.slice(n*4,n*4+4);
export const physicsReady = shapeId => ids.includes(shapeId);
export function fillingColor(work){
  if(work.filling!==undefined)return work.filling;
  return ['chocolate','tart'].includes(work.shapeId)?work.palette[1]:null;
}
export function squishy(shapeId,variant=0) {
  const info=catalog[shapeId];
  return {schemaVersion:1, shapeId, variant, name:info.name, palette:[...info.colors],
    decorations:[], wax:{color:0, thickness:50, gloss:65, mask:[]}, colored:false, decorated:false, cured:false};
}
