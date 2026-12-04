# 欧洲十国 2027 计算器更新

更新日期：2026-12-04。范围为 `/eu-uk/` 的配送费及利润测算。

## 页面行为

- 默认采用 2027-01-15 起的淡季费率。勾选“使用 2026 旺季费用”后同时切换尺寸、重量、基础费及对应优惠规则。
- 2026 淡季仅保留给旧记录恢复；修改输入或再次提交后使用页面所选版本。新记录保存费率版本和利润参数。
- 支持 UK、DE、FR、IT、ES、NL、SE、PL、BE、IE。本地、Pan-EU、EFN、Remote 分表取价；无报价的路线不借用邻国金额。
- 2027 普通标准包裹边界扩大，普通大件改为四档固定重量区间；指定类目保留七档尺寸及实重每 100g 递增规则。Special oversize 优先判断并按实重计算。
- 低价资格按售价、35 × 25 × 12 cm 和 400g 实重判断；不能仅凭费表中的 960g 行认定有资格。
- SIPP、符合条件的大件包装费、同 ASIN 多件优惠、爱尔兰标准与优惠费率、泛欧大件费分别列示。
- 低库存费可选择评估日期；4 月前使用 30/90 天供货天数，4 月起选择已确认或用于情景估算的收费档位，并核对豁免。未形成未来四周实际出货数据时不自动预测。
- 利润支持 GBP / EUR / SEK / PLN、各站标准 VAT 默认值、佣金及最低佣金、家用纺织品与地毯及 3D 打印机佣金规则、按主体与站点估算数字服务费。
- 毛利率分母仍为含税成交单价。头程沿用实重与体积重较大值（体积重除数 6000），RMB 成本通过“1 本币折合人民币”汇率换算。GBP / EUR 原参考汇率保留；SEK / PLN 必须填写核算汇率。
- 同步 FBA 时重新计算当前输入；多件优惠同时同步折后单价。修改参数清除旧结果，费用未核定完整时阻止自动同步。

## 人工核价与估算边界

1. 指定类目 Remote 费表 Q/R 列方向和币种有歧义，不能自动套用；页面要求手填已核定基础费。
2. 2027 SIPP 表未直接给出七个指定类目的对应减免，Remote SIPP/包装及指定类目多件减免也有缺口；不按 0 视为完整报价。手填金额可明确输入 0。
3. 泛欧大件费不能只凭跨国配送判断；需要确认库存分布、原入仓国家与豁免条件。官方未列国家的附加费需人工核定。
4. 燃油默认按基础配送费的 2% 估算；与优惠及其他附加费叠加的计费基数尚未完整确认。可直接覆盖本件燃油金额。
5. 数字服务费默认基数采用基础配送费减已知折扣；可改计费基数、手填数字服务费，或选择已包含在手填费用中，避免重复计费。
6. Heavy oversize 超过 31.5kg 的递增部分暂按整公斤向上取整估算，页面明确提示附件未说明小数递增口径，可手填核定费用。Special oversize 延续已核验的整公斤递增规则。
7. 仓储、退货、移除、清货、广告和不可抵扣服务 VAT 未纳入此次利润公式。

## 数据与维护

`scripts/import-eu-2027.py SOURCE_DIR` 从 9 个公开官方工作簿生成 `History/fba-eu-2027-data.js`。来源 URL、文件 SHA-256 和核对日期保存在生成文件中。各表分别校验表头，金额按展示精度保留两位，空报价保留 `null`。

工作簿来自 [Amazon 官方附件目录](https://m.media-amazon.com/images/G/02/marketplace-creative/spec/asuri/Local_and_PanEU_fulfilment_en_gb.xlsx)：Local_and_PanEU_fulfilment、Low_price_FBA、SIPP、Multi-Unit_fees、European_fulfilment、Ireland_Fulfilment、PanEU_oversize_Surcharge、Referral_Fees、Sizetier_structure_changes（均为 `_en_gb.xlsx`）。同时对照用户提供的《Amazon欧洲10国_2027销售费用与计费标准完整版》及英国整理文件。

补充来源：[数字服务费矩阵](https://sellercentral.amazon.co.uk/help/hub/reference/external/GMVQXVHHG8Q8KN7L)、[欧洲标准 VAT](https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/indexamp_en.htm)、[低价 FBA 规则](https://sellercentral.amazon.co.uk/help/hub/reference/GJTAVU7P2W2VE8Q9)。VAT 允许按商品手动修改。

2027 引擎独立于旧费率，旧数据文件保持原样。共享利润渲染器仅增加可选扩展字段、佣金金额及费用明细；其他市场原公式继续使用原逻辑。发布脚本包含新增三个脚本，欧洲页面使用新缓存版本。

## 验证

自动检查覆盖十国价格列、币种、尺寸边界、实重/体积重、400g 资格、100g 递增、SIPP、包装费、多件优惠、缺失报价、泛欧适用条件、低库存日期、人工 0 元覆盖、佣金阶梯、数字服务费、含税售价分母、同步及历史记录。另运行全部原有测试和静态站点构建。

浏览器核对了 2027 默认、2026 旺季切换、Pan-EU 示例 €16.60 的费用拆解、利润同步、输入变更清除旧利润、波兰 PLN / 23% VAT / 空汇率，以及待核定费用阻止同步。诊断时观察到首次页面脚本启动前的 MutationObserver 报错和宿主 iframe 的 ResizeObserver 通知；没有观察到相关计算失败，未为此更改共享布局代码。临时诊断脚本不包含在构建产物中。
