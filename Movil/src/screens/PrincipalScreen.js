import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
  ScrollView,
  Modal,
  TextInput,
} from 'react-native';
import {
  getProducts,
  createPedido,
  getInventarios,
  updateInventario,
  API_URL,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const ESTILOS_FILTRO = [
  'Todas',
  'Beisboleras',
  'Rompevientos',
  'Impermeable',
  'Invierno',
  'Sacos',
];

const SUBFILTROS_SACOS = ['Todos los Sacos', 'Con capota', 'Sin capota'];
const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const TOP_TAGS = [
  'Más Vendido',
  'Nueva Colección',
  'Alta Protección',
  'Edición Limitada',
  'Confección Bogotá',
];

const getServerOrigin = () => {
  const cleanApi = String(API_URL || '').trim().replace(/\/+$/, '');
  return cleanApi.replace(/\/api$/i, '');
};

const resolveProductImageUri = (itemOrRaw) => {
  if (!itemOrRaw) return null;
  const raw =
    typeof itemOrRaw === 'string'
      ? itemOrRaw
      : itemOrRaw.imagen ||
        itemOrRaw.imagen_url ||
        itemOrRaw.foto ||
        itemOrRaw.image ||
        itemOrRaw.image_url ||
        itemOrRaw.url ||
        itemOrRaw.path ||
        null;

  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }

  const serverOrigin = getServerOrigin();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i,
      serverOrigin
    );
  }

  const normalizedPath = trimmed
    .replace(/^\/+/, '')
    .replace(/^storage\/app\/public\//i, '')
    .replace(/^public\//i, '');

  if (
    normalizedPath.startsWith('api/storage-file/') ||
    normalizedPath.startsWith('storage/')
  ) {
    return `${serverOrigin}/${normalizedPath}`;
  }

  return `${serverOrigin}/api/storage-file/${normalizedPath}`;
};

const detectTipoPrenda = (item) => {
  const safeItem = item || {};
  if (safeItem.tipo_prenda && String(safeItem.tipo_prenda).trim()) {
    return String(safeItem.tipo_prenda).trim();
  }
  const texto = `${safeItem.estilo || ''} ${safeItem.categoria || ''} ${
    safeItem.linea || ''
  } ${safeItem.nombre || ''} ${safeItem.descripcion || ''}`.toLowerCase();

  if (texto.includes('saco') && texto.includes('sin capota')) return 'Saco sin capota';
  if (texto.includes('saco') && (texto.includes('capota') || texto.includes('hoodie'))) {
    return 'Saco con capota';
  }
  if (texto.includes('saco')) return 'Saco con capota';
  if (texto.includes('beisbol')) return 'Beisbolera';
  if (texto.includes('rompe') || texto.includes('viento')) return 'Rompevientos';
  if (texto.includes('impermeable') || texto.includes('prom')) return 'Impermeable';
  if (texto.includes('invierno') || texto.includes('nordica')) return 'Invierno';
  return 'Beisbolera';
};

const detectTopTag = (item, idx = 0) => {
  const customTag = item?.etiqueta || item?.badge;
  if (typeof customTag === 'string' && customTag.trim()) {
    return customTag.trim();
  }
  const safeIdx = Math.abs(Number(idx) || 0) % TOP_TAGS.length;
  return TOP_TAGS[safeIdx] || 'Nueva Colección';
};

const getTopTagColor = (tagText) => {
  const t = String(tagText || '').toLowerCase();
  if (t.includes('más vendido') || t.includes('mas vendido')) return '#DC2626';
  if (t.includes('nueva')) return '#002D62';
  if (t.includes('protección') || t.includes('proteccion')) return '#2563EB';
  if (t.includes('limitada')) return '#7C3AED';
  return '#0F294A';
};

export default function PrincipalScreen({ user, isAdmin, onNavigateTab }) {
  const [products, setProducts] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [estiloActivo, setEstiloActivo] = useState('Todas');
  const [subfiltroSaco, setSubfiltroSaco] = useState('Todos los Sacos');
  const [brokenImages, setBrokenImages] = useState({});

  // Modal emergente de Detalles (igual que web)
  const [detailModalProduct, setDetailModalProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState('M');

  // Bolsa de compras rápida desde Principal
  const [bagItems, setBagItems] = useState([]);
  const [bagModalOpen, setBagModalOpen] = useState(false);
  const [clienteNombre, setClienteNombre] = useState(user?.name || '');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [submittingBag, setSubmittingBag] = useState(false);

  useEffect(() => {
    if (user?.name && !clienteNombre) setClienteNombre(user.name);
  }, [user, clienteNombre]);

  const loadFeatured = useCallback(async () => {
    try {
      const [prodRes, invRes] = await Promise.all([
        getProducts().catch(() => []),
        getInventarios().catch(() => []),
      ]);
      const pList = Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
      const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];
      setProducts(Array.isArray(pList) ? pList : []);
      setInventarios(Array.isArray(iList) ? iList : []);
      setBrokenImages({});
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeatured();
  }, [loadFeatured]);

  const getStockForProduct = (prod) => {
    const pid = String(prod?.id ?? prod?.id_producto ?? '');
    const match = inventarios.find(
      (inv) =>
        String(inv.id_producto ?? inv.product_id ?? '') === pid ||
        (prod?.nombre &&
          String(inv.nombre || '').trim().toLowerCase() ===
            String(prod.nombre).trim().toLowerCase())
    );
    if (match) return Number(match.cantidad ?? match.stock ?? 0);
    return prod?.stock != null ? Number(prod.stock) : null;
  };

  const filteredProducts = useMemo(() => {
    const base = Array.isArray(products) ? products : [];
    if (estiloActivo === 'Todas') return base;

    return base.filter((item) => {
      const tipo = detectTipoPrenda(item).toLowerCase();
      if (estiloActivo === 'Beisboleras') return tipo.includes('beisbol');
      if (estiloActivo === 'Rompevientos') return tipo.includes('rompe');
      if (estiloActivo === 'Impermeable') return tipo.includes('impermeable');
      if (estiloActivo === 'Invierno') return tipo.includes('invierno');
      if (estiloActivo === 'Sacos') {
        if (!tipo.includes('saco')) return false;
        if (subfiltroSaco === 'Con capota') return tipo.includes('con capota');
        if (subfiltroSaco === 'Sin capota') return tipo.includes('sin capota');
        return true;
      }
      return true;
    });
  }, [products, estiloActivo, subfiltroSaco]);

  const openDetailsModal = (item) => {
    setDetailModalProduct(item);
    setSelectedSize(item?.talla && TALLAS.includes(item.talla) ? item.talla : 'M');
  };

  const handleAddToBag = (prod, chosenSize, openBagAfter = false) => {
    if (!prod) return;
    const pid = prod.id ?? prod.id_producto ?? prod.nombre;
    const tallaFinal = chosenSize || prod.talla || 'M';
    const nombreFinal = prod.nombre || 'Prenda JacketsCorp';

    setBagItems((prev) => {
      const idx = prev.findIndex(
        (i) => String(i.productId) === String(pid) && i.talla === tallaFinal
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], cantidad: copy[idx].cantidad + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          productId: pid,
          nombre: nombreFinal,
          precio: Number(prod.precio || 0),
          talla: tallaFinal,
          color: prod.color || 'Estándar',
          cantidad: 1,
        },
      ];
    });

    setDetailModalProduct(null);
    if (openBagAfter) {
      setBagModalOpen(true);
    } else {
      Alert.alert(
        'Agregado a la Bolsa',
        `"${nombreFinal}" (Talla ${tallaFinal}) se agregó a tu bolsa.`,
        [
          { text: 'Seguir viendo', style: 'cancel' },
          { text: 'Ver bolsa', onPress: () => setBagModalOpen(true) },
        ]
      );
    }
  };

  const handleRemoveBagItem = (indexToRemove) => {
    setBagItems((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleCheckoutBag = async () => {
    if (bagItems.length === 0) return;
    if (!clienteNombre.trim() || !telefono.trim() || !direccion.trim()) {
      Alert.alert('Datos requeridos', 'Completa nombre, teléfono y dirección en Bogotá.');
      return;
    }

    setSubmittingBag(true);
    try {
      for (let i = 0; i < bagItems.length; i++) {
        const it = bagItems[i];
        const code = `JC-${Date.now().toString().slice(-6)}-${i + 1}`;
        await createPedido({
          id_producto: it.productId || null,
          nombre_producto: it.nombre,
          talla: it.talla,
          color: it.color,
          cantidad: it.cantidad,
          nombre_cliente: clienteNombre.trim(),
          telefono: telefono.trim(),
          direccion: direccion.trim(),
          email_cliente: user?.email || null,
          codigo_registro: code,
          descontar_stock: true,
        });

        const invMatch = inventarios.find(
          (inv) =>
            String(inv.id_producto ?? inv.product_id ?? '') === String(it.productId ?? '') ||
            String(inv.nombre || '').trim().toLowerCase() ===
              String(it.nombre || '').trim().toLowerCase()
        );
        if (invMatch && typeof updateInventario === 'function') {
          const invId = invMatch.id ?? invMatch.id_inventario;
          const nextStock = Math.max(
            0,
            Number(invMatch.cantidad ?? invMatch.stock ?? 0) - it.cantidad
          );
          await updateInventario(invId, {
            cantidad: nextStock,
            stock: nextStock,
          }).catch(() => null);
        }
      }

      setBagItems([]);
      setBagModalOpen(false);
      setTelefono('');
      setDireccion('');
      loadFeatured();
      Alert.alert('Pedido Confirmado', 'Tu pedido en Bogotá fue registrado y descontado del stock.');
    } catch (err) {
      Alert.alert('Error al procesar bolsa', err.message);
    } finally {
      setSubmittingBag(false);
    }
  };

  const heroFeaturedProduct = products[0] || null;
  const heroFeaturedImg = resolveProductImageUri(heroFeaturedProduct);
  const totalBagUnits = bagItems.reduce((acc, i) => acc + i.cantidad, 0);
  const totalBagCOP = bagItems.reduce((acc, i) => acc + i.cantidad * i.precio, 0);

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={filteredProducts}
        keyExtractor={(item, idx) => String(item?.id ?? item?.id_producto ?? idx)}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFeatured();
            }}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.heroDark}>
              <View style={styles.heroTopRow}>
                <View style={styles.seasonPill}>
                  <View style={styles.redDot} />
                  <Text style={styles.seasonPillText}>COLECCIÓN OTOÑO / INVIERNO 2026</Text>
                </View>

                <TouchableOpacity
                  style={styles.bagPillBtn}
                  onPress={() => setBagModalOpen(true)}
                >
                  <Text style={styles.bagPillText}>🛒 Bolsa ({totalBagUnits})</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.heroMainTitle}>
                Diseño, Protección y{' '}
                <Text style={styles.heroHighlightBlue}>Carácter</Text> en Cada Prenda.
              </Text>

              <Text style={styles.heroDesc}>
                Chaquetas de diseño exclusivo, textiles impermeables de alto rendimiento y
                confección especializada en beisboleras, rompevientos y sacos para destacar
                en el clima de Bogotá.
              </Text>

              <View style={styles.heroBtnRow}>
                <TouchableOpacity
                  style={styles.heroRedBtn}
                  onPress={() => onNavigateTab('products')}
                >
                  <Text style={styles.heroRedBtnText}>Explorar Colección</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.heroShowcaseCard}>
                {Boolean(heroFeaturedImg) && !brokenImages['hero-0'] ? (
                  <Image
                    source={{ uri: heroFeaturedImg }}
                    style={styles.heroShowcaseImg}
                    resizeMode="cover"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, 'hero-0': true }))
                    }
                  />
                ) : (
                  <View style={styles.heroEmblemBox}>
                    <View style={styles.jacketOutline}>
                      <View style={styles.jacketCenterLine} />
                    </View>
                    <Text style={styles.heroEmblemBrand}>
                      JACKETS<Text style={{ color: '#60A5FA' }}>CORP</Text>
                    </Text>
                  </View>
                )}

                <View style={styles.heroShowcaseFooter}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <View style={styles.seasonBadgeMini}>
                      <Text style={styles.seasonBadgeMiniText}>DESTACADA DE TEMPORADA</Text>
                    </View>
                    <Text style={styles.showcaseTitle} numberOfLines={1}>
                      {heroFeaturedProduct?.nombre || 'Colección Chaquetas & Sacos 2026'}
                    </Text>
                    <Text style={styles.showcaseSub} numberOfLines={1}>
                      Acabados premium · Tallas XS a XXL · Bogotá
                    </Text>
                  </View>
                  {heroFeaturedProduct && (
                    <TouchableOpacity
                      style={styles.verFichaBtn}
                      onPress={() => openDetailsModal(heroFeaturedProduct)}
                    >
                      <Text style={styles.verFichaText}>Ver Ficha →</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <View style={styles.heroDivider} />

              <View style={styles.metricsRow}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricValue}>+2.500</Text>
                  <Text style={styles.metricLabel}>Clientes satisfechos</Text>
                </View>
                <View style={styles.metricCol}>
                  <Text style={styles.metricValue}>100%</Text>
                  <Text style={styles.metricLabel}>Garantía en confección</Text>
                </View>
                <View style={styles.metricCol}>
                  <Text style={styles.metricValue}>24-48h</Text>
                  <Text style={styles.metricLabel}>Envío ágil en Bogotá</Text>
                </View>
              </View>
            </View>

            <View style={styles.featuredHeader}>
              <Text style={styles.curatedLabel}>CATÁLOGO OFICIAL JACKETSCORP</Text>
              <Text style={styles.featuredHeading}>Nuestras Chaquetas y Sacos</Text>
              <Text style={styles.featuredSub}>
                Filtra por tipo de prenda y revisa las especificaciones detalladas de cada referencia.
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {ESTILOS_FILTRO.map((estilo) => {
                  const active = estiloActivo === estilo;
                  return (
                    <TouchableOpacity
                      key={estilo}
                      style={[styles.styleChip, active && styles.styleChipActive]}
                      onPress={() => {
                        setEstiloActivo(estilo);
                        if (estilo !== 'Sacos') setSubfiltroSaco('Todos los Sacos');
                      }}
                    >
                      <Text style={[styles.styleChipText, active && styles.styleChipTextActive]}>
                        {estilo}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {estiloActivo === 'Sacos' && (
                <View style={styles.subfilterRow}>
                  {SUBFILTROS_SACOS.map((sub) => {
                    const active = subfiltroSaco === sub;
                    return (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.subChip, active && styles.subChipActive]}
                        onPress={() => setSubfiltroSaco(sub)}
                      >
                        <Text style={[styles.subChipText, active && styles.subChipTextActive]}>
                          {sub}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="large" color={JC_COLORS.primary} style={{ marginVertical: 24 }} />
          ) : (
            <Text style={styles.empty}>No hay prendas registradas en esta categoría.</Text>
          )
        }
        renderItem={({ item, index }) => {
          const safeItem = item || {};
          const keyId = String(safeItem.id ?? safeItem.id_producto ?? index);
          const imgUri = resolveProductImageUri(safeItem);
          const isBroken = Boolean(brokenImages[keyId]);
          const tipoPrenda = detectTipoPrenda(safeItem);
          const topTag = detectTopTag(safeItem, index);
          const topTagBg = getTopTagColor(topTag);
          const stockDisp = getStockForProduct(safeItem);

          return (
            <View style={styles.productCard}>
              <View style={styles.mediaBox}>
                {Boolean(imgUri) && !isBroken ? (
                  <Image
                    source={{ uri: imgUri }}
                    style={styles.productImg}
                    resizeMode="cover"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [keyId]: true }))
                    }
                  />
                ) : (
                  <View style={styles.fallbackDarkMedia}>
                    <View style={styles.jacketOutlineSm}>
                      <View style={styles.jacketCenterLineSm} />
                    </View>
                    <Text style={styles.fallbackSerieText}>COLECCIÓN PREMIUM 2026</Text>
                  </View>
                )}

                <View style={[styles.topTagBadge, { backgroundColor: topTagBg }]}>
                  <Text style={styles.topTagText}>{topTag}</Text>
                </View>

                <View style={styles.styleCornerBadge}>
                  <Text style={styles.styleCornerText}>{tipoPrenda}</Text>
                </View>
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.productTitle}>
                  {String(safeItem.nombre || 'PRENDA JACKETSCORP').toUpperCase()}
                </Text>

                <View style={styles.verticalSpecsBox}>
                  <Text style={styles.specRow}>
                    <Text style={styles.specKey}>Tipo de prenda: </Text>
                    {tipoPrenda}
                  </Text>
                  <Text style={styles.specRow}>
                    <Text style={styles.specKey}>Línea: </Text>
                    {safeItem.categoria || safeItem.linea || 'Unisex'}
                  </Text>
                  <Text style={styles.specRow}>
                    <Text style={styles.specKey}>Talla base: </Text>
                    {safeItem.talla || 'M'}
                  </Text>
                  <Text style={styles.specRow}>
                    <Text style={styles.specKey}>Color: </Text>
                    {safeItem.color || 'Clásico'}
                  </Text>
                  {Boolean(safeItem.descripcion) && (
                    <Text style={styles.specRow}>
                      <Text style={styles.specKey}>Material / Detalle: </Text>
                      {safeItem.descripcion}
                    </Text>
                  )}
                  {stockDisp !== null && (
                    <Text style={styles.specRow}>
                      <Text style={styles.specKey}>Disponibilidad: </Text>
                      {stockDisp > 0 ? `${stockDisp} unidades en Bogotá` : 'Agotado'}
                    </Text>
                  )}
                </View>

                <View style={styles.cardDivider} />

                <View style={styles.cardBottomRow}>
                  <View>
                    <Text style={styles.priceCaption}>Precio unitario</Text>
                    <Text style={styles.productPrice}>
                      ${Number(safeItem.precio || 0).toLocaleString('es-CO')} COP
                    </Text>
                  </View>

                  <View style={styles.cardActionGroup}>
                    <TouchableOpacity
                      style={styles.detailsBtn}
                      onPress={() => openDetailsModal(safeItem)}
                    >
                      <Text style={styles.detailsBtnText}>👁 Detalles</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cartIconBtn}
                      onPress={() => handleAddToBag(safeItem, safeItem.talla || 'M', false)}
                    >
                      <Text style={styles.cartIconText}>🛒</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          <View style={styles.footerDark}>
            <Text style={styles.footerBrand}>
              Jackets<Text style={{ color: '#3B82F6' }}>Corp</Text>
            </Text>
            <Text style={styles.footerAbout}>
              Marca bogotana especializada en chaquetas beisboleras, rompevientos,
              impermeables y sacos con o sin capota de alto desempeño.
            </Text>

            <View style={styles.footerInfoBlock}>
              <Text style={styles.footerHeading}>Contacto Directo</Text>
              <Text style={styles.footerLine}>+57 300 123 4567</Text>
              <Text style={styles.footerLine}>jacketscorp@gmail.com</Text>
              <Text style={styles.footerLine}>Lun – Sáb: 8:00 a.m. – 6:00 p.m.</Text>
              <Text style={styles.footerLine}>Bogotá, Colombia</Text>
            </View>

            <View style={styles.footerQuickRow}>
              <TouchableOpacity onPress={() => onNavigateTab('products')}>
                <Text style={styles.footerLink}>Productos</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onNavigateTab('pedidos')}>
                <Text style={styles.footerLink}>{isAdmin ? 'Pedidos' : 'Mis Pedidos'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onNavigateTab('citas')}>
                <Text style={styles.footerLink}>Citas</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.footerBottomBar}>
              <Text style={styles.copyrightText}>
                © 2026 JacketsCorp · Envíos exclusivos en Bogotá, Colombia.
              </Text>
            </View>
          </View>
        }
      />

      {/* VENTANA EMERGENTE DE DETALLES */}
      <Modal
        visible={Boolean(detailModalProduct)}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailModalProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailModalCard}>
            <View style={styles.detailModalHeader}>
              <Text style={styles.detailModalHeaderTitle} numberOfLines={1}>
                🧥 {detailModalProduct?.nombre || 'Detalle de Prenda'}
              </Text>
              <TouchableOpacity onPress={() => setDetailModalProduct(null)}>
                <Text style={styles.detailCloseText}>✕ Cerrar</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.detailModalBody}>
              {Boolean(resolveProductImageUri(detailModalProduct)) && (
                <Image
                  source={{ uri: resolveProductImageUri(detailModalProduct) }}
                  style={styles.detailModalImg}
                  resizeMode="cover"
                />
              )}

              <View style={styles.detailBadgesRow}>
                <View style={styles.detailBadgeBlue}>
                  <Text style={styles.detailBadgeBlueText}>Nueva Colección</Text>
                </View>
                <View style={styles.detailBadgeOutline}>
                  <Text style={styles.detailBadgeOutlineText}>
                    {detectTipoPrenda(detailModalProduct)}
                  </Text>
                </View>
              </View>

              <Text style={styles.detailProdName}>{detailModalProduct?.nombre}</Text>
              <Text style={styles.detailProdDesc}>
                {detailModalProduct?.descripcion || 'Confección especializada JacketsCorp'}
              </Text>

              <View style={styles.priceBox}>
                <Text style={styles.priceBoxCaption}>Valor unitario</Text>
                <Text style={styles.priceBoxValue}>
                  ${Number(detailModalProduct?.precio || 0).toLocaleString('es-CO')} COP
                </Text>
                <Text style={styles.bogotaShippingText}>
                  🚚 Envío asegurado en Bogotá
                </Text>
              </View>

              <Text style={styles.selectSizeLabel}>Selecciona tu talla:</Text>
              <View style={styles.sizesRow}>
                {TALLAS.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <TouchableOpacity
                      key={sz}
                      style={[styles.sizeBoxBtn, active && styles.sizeBoxBtnActive]}
                      onPress={() => setSelectedSize(sz)}
                    >
                      <Text
                        style={[styles.sizeBoxText, active && styles.sizeBoxTextActive]}
                      >
                        {sz}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.techTitle}>Especificaciones Técnicas</Text>
              <View style={styles.techList}>
                <Text style={styles.techItem}>
                  ✔ Referencia: {detailModalProduct?.nombre}
                </Text>
                <Text style={styles.techItem}>
                  ✔ Tipo de prenda: {detectTipoPrenda(detailModalProduct)}
                </Text>
                <Text style={styles.techItem}>
                  ✔ Talla seleccionada: {selectedSize} · Color:{' '}
                  {detailModalProduct?.color || 'Clásico'}
                </Text>
                <Text style={styles.techItem}>
                  ✔ Stock disponible:{' '}
                  {getStockForProduct(detailModalProduct) !== null
                    ? `${getStockForProduct(detailModalProduct)} unidades`
                    : 'Disponible en Bogotá'}
                </Text>
                <Text style={styles.techItem}>
                  ✔ Garantía de confección JacketsCorp
                </Text>
              </View>

              <TouchableOpacity
                style={styles.addBagFullBtn}
                onPress={() => handleAddToBag(detailModalProduct, selectedSize, false)}
              >
                <Text style={styles.addBagFullBtnText}>🛒 Agregar a la Bolsa</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de Bolsa */}
      <Modal
        visible={bagModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBagModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bagModalCard}>
            <View style={styles.bagTop}>
              <Text style={styles.bagTitle}>Mi Bolsa ({totalBagUnits})</Text>
              <TouchableOpacity onPress={() => setBagModalOpen(false)}>
                <Text style={{ color: JC_COLORS.accentRed, fontWeight: '800' }}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              {bagItems.length === 0 ? (
                <Text style={styles.empty}>Tu bolsa está vacía. Agrega una prenda desde el catálogo.</Text>
              ) : (
                <>
                  {bagItems.map((it, idx) => (
                    <View key={`${it.productId}-${it.talla}-${idx}`} style={styles.bagItemRow}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={{ fontWeight: '700', color: JC_COLORS.textPrimary }}>
                          {it.nombre} (Talla {it.talla}) x{it.cantidad}
                        </Text>
                        <Text style={{ fontWeight: '800', color: JC_COLORS.primary, marginTop: 2 }}>
                          ${(it.precio * it.cantidad).toLocaleString('es-CO')} COP
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => handleRemoveBagItem(idx)}>
                        <Text style={{ color: JC_COLORS.accentRed, fontWeight: '700', fontSize: 12 }}>
                          Quitar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))}

                  <Text style={styles.bagTotalText}>
                    Total: ${totalBagCOP.toLocaleString('es-CO')} COP · Envío en Bogotá
                  </Text>

                  <TextInput
                    style={styles.input}
                    placeholder="Nombre completo *"
                    placeholderTextColor={JC_COLORS.placeholder}
                    value={clienteNombre}
                    onChangeText={setClienteNombre}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Teléfono *"
                    placeholderTextColor={JC_COLORS.placeholder}
                    keyboardType="phone-pad"
                    value={telefono}
                    onChangeText={setTelefono}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Dirección en Bogotá *"
                    placeholderTextColor={JC_COLORS.placeholder}
                    value={direccion}
                    onChangeText={setDireccion}
                  />

                  <TouchableOpacity
                    style={styles.addBagFullBtn}
                    onPress={handleCheckoutBag}
                    disabled={submittingBag}
                  >
                    <Text style={styles.addBagFullBtnText}>
                      {submittingBag ? 'Procesando Pedido...' : 'Confirmar Pedido en Bogotá'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 24,
    backgroundColor: '#F8FAFC',
  },
  heroDark: {
    backgroundColor: '#0B192C',
    marginHorizontal: JC_SPACING.sm,
    borderRadius: JC_RADIUS.lg,
    padding: 18,
    marginBottom: 18,
    borderBottomWidth: 3,
    borderBottomColor: JC_COLORS.accentRed,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  seasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: JC_RADIUS.pill,
  },
  redDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: JC_COLORS.accentRed,
  },
  seasonPillText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bagPillBtn: {
    backgroundColor: '#002D62',
    borderWidth: 1,
    borderColor: '#60A5FA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: JC_RADIUS.pill,
  },
  bagPillText: {
    color: JC_COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  heroMainTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: JC_COLORS.white,
    lineHeight: 31,
  },
  heroHighlightBlue: {
    color: '#3B82F6',
  },
  heroDesc: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 10,
    lineHeight: 19,
  },
  heroBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 18,
  },
  heroRedBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: JC_RADIUS.sm + 2,
  },
  heroRedBtnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  heroShowcaseCard: {
    backgroundColor: '#11223A',
    borderRadius: JC_RADIUS.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 16,
  },
  heroShowcaseImg: {
    width: '100%',
    height: 155,
  },
  heroEmblemBox: {
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0E1E34',
  },
  jacketOutline: {
    width: 54,
    height: 54,
    borderWidth: 2,
    borderColor: JC_COLORS.white,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  jacketCenterLine: {
    width: 2,
    height: 36,
    backgroundColor: JC_COLORS.white,
  },
  heroEmblemBrand: {
    color: JC_COLORS.white,
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 1.5,
  },
  heroShowcaseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#0C1A2E',
  },
  seasonBadgeMini: {
    alignSelf: 'flex-start',
    backgroundColor: JC_COLORS.accentRed,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  seasonBadgeMiniText: {
    color: JC_COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
  showcaseTitle: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  showcaseSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  verFichaBtn: {
    backgroundColor: JC_COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JC_RADIUS.sm,
  },
  verFichaText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 11,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginBottom: 14,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricCol: {
    flex: 1,
  },
  metricValue: {
    color: JC_COLORS.white,
    fontWeight: '900',
    fontSize: 15,
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },
  featuredHeader: {
    paddingHorizontal: JC_SPACING.md,
    marginBottom: 12,
  },
  curatedLabel: {
    color: JC_COLORS.accentRed,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  featuredHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  featuredSub: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 4,
    marginBottom: 12,
  },
  filterChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  styleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm + 2,
    backgroundColor: JC_COLORS.white,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  styleChipActive: {
    backgroundColor: '#002D62',
    borderColor: '#002D62',
  },
  styleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  styleChipTextActive: {
    color: JC_COLORS.white,
  },
  subfilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  subChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: JC_RADIUS.pill,
    backgroundColor: '#E2E8F0',
  },
  subChipActive: {
    backgroundColor: JC_COLORS.accentRed,
  },
  subChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  subChipTextActive: {
    color: JC_COLORS.white,
  },
  empty: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    marginVertical: 20,
    fontSize: 13,
  },
  productCard: {
    backgroundColor: JC_COLORS.white,
    marginHorizontal: JC_SPACING.md,
    marginBottom: 14,
    borderRadius: JC_RADIUS.lg,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    overflow: 'hidden',
    elevation: 2,
  },
  mediaBox: {
    position: 'relative',
    height: 185,
    backgroundColor: '#F1F5F9',
  },
  productImg: {
    width: '100%',
    height: '100%',
  },
  fallbackDarkMedia: {
    flex: 1,
    backgroundColor: '#0E1E34',
    justifyContent: 'center',
    alignItems: 'center',
  },
  jacketOutlineSm: {
    width: 44,
    height: 44,
    borderWidth: 2,
    borderColor: JC_COLORS.white,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  jacketCenterLineSm: {
    width: 2,
    height: 28,
    backgroundColor: JC_COLORS.white,
  },
  fallbackSerieText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  topTagBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.pill,
  },
  topTagText: {
    color: JC_COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },
  styleCornerBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  styleCornerText: {
    color: JC_COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  cardBody: {
    padding: 14,
  },
  productTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  verticalSpecsBox: {
    gap: 4,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: JC_RADIUS.sm + 2,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  specRow: {
    fontSize: 12,
    color: JC_COLORS.textPrimary,
    lineHeight: 17,
  },
  specKey: {
    fontWeight: '800',
    color: '#002D62',
  },
  cardDivider: {
    height: 1,
    backgroundColor: JC_COLORS.borderLight,
    marginVertical: 10,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceCaption: {
    fontSize: 10,
    color: JC_COLORS.textMuted,
    fontWeight: '600',
  },
  productPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: '#002D62',
  },
  cardActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailsBtn: {
    backgroundColor: '#002D62',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: JC_RADIUS.sm,
  },
  detailsBtnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  cartIconBtn: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm,
  },
  cartIconText: {
    fontSize: 14,
  },
  footerDark: {
    backgroundColor: '#0B192C',
    marginHorizontal: JC_SPACING.sm,
    marginTop: 12,
    borderRadius: JC_RADIUS.lg,
    padding: 18,
  },
  footerBrand: {
    color: JC_COLORS.white,
    fontSize: 18,
    fontWeight: '900',
  },
  footerAbout: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 14,
  },
  footerInfoBlock: {
    marginBottom: 14,
  },
  footerHeading: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
    marginBottom: 6,
  },
  footerLine: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 3,
  },
  footerQuickRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 14,
  },
  footerLink: {
    color: '#CBD5E1',
    fontWeight: '700',
    fontSize: 12,
  },
  footerBottomBar: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 12,
  },
  copyrightText: {
    color: '#64748B',
    fontSize: 11,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  detailModalCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.lg,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  detailModalHeader: {
    backgroundColor: '#002D62',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailModalHeaderTitle: {
    color: JC_COLORS.white,
    fontSize: 15,
    fontWeight: '900',
    flex: 1,
    paddingRight: 8,
  },
  detailCloseText: {
    color: JC_COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  detailModalBody: {
    padding: 16,
  },
  detailModalImg: {
    width: '100%',
    height: 210,
    borderRadius: JC_RADIUS.md,
    marginBottom: 12,
    backgroundColor: '#F1F5F9',
  },
  detailBadgesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  detailBadgeBlue: {
    backgroundColor: '#002D62',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.pill,
  },
  detailBadgeBlueText: {
    color: JC_COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  detailBadgeOutline: {
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.pill,
  },
  detailBadgeOutlineText: {
    color: JC_COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  detailProdName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  detailProdDesc: {
    fontSize: 13,
    color: JC_COLORS.textMuted,
    marginTop: 3,
    marginBottom: 12,
  },
  priceBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: JC_RADIUS.md,
    padding: 12,
    marginBottom: 14,
  },
  priceBoxCaption: {
    fontSize: 11,
    color: JC_COLORS.textMuted,
    fontWeight: '700',
  },
  priceBoxValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#002D62',
    marginVertical: 2,
  },
  bogotaShippingText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 2,
  },
  selectSizeLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  sizesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  sizeBoxBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    backgroundColor: JC_COLORS.white,
  },
  sizeBoxBtnActive: {
    backgroundColor: '#002D62',
    borderColor: '#002D62',
  },
  sizeBoxText: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  sizeBoxTextActive: {
    color: JC_COLORS.white,
  },
  techTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
  },
  techList: {
    gap: 6,
    marginBottom: 16,
  },
  techItem: {
    fontSize: 12,
    color: JC_COLORS.textSecondary,
    borderBottomWidth: 1,
    borderBottomColor: JC_COLORS.borderLight,
    paddingBottom: 5,
  },
  addBagFullBtn: {
    backgroundColor: '#002D62',
    paddingVertical: 13,
    borderRadius: JC_RADIUS.md,
    alignItems: 'center',
  },
  addBagFullBtnText: {
    color: JC_COLORS.white,
    fontWeight: '900',
    fontSize: 14,
  },
  bagModalCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.lg,
    padding: 16,
    maxHeight: '88%',
  },
  bagTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  bagTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#002D62',
  },
  bagItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: JC_COLORS.borderLight,
  },
  bagTotalText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#002D62',
    marginVertical: 10,
  },
  input: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: JC_COLORS.textPrimary,
    marginBottom: 8,
  },
});
