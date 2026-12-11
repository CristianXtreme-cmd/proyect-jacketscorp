import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  getProducts,
  createProduct,
  deleteProduct,
  createPedido,
  getInventarios,
  updateInventario,
  deleteInventario,
  API_URL,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const GENEROS = ['Hombre', 'Mujer', 'Unisex'];
const TIPOS_PRENDA = [
  'Beisbolera',
  'Rompevientos',
  'Impermeable',
  'Invierno',
  'Saco con capota',
  'Saco sin capota',
];

const getServerOrigin = () => {
  const cleanApi = String(API_URL || '').trim().replace(/\/+$/, '');
  return cleanApi.replace(/\/api$/i, '');
};

const getCleanApiBase = () => {
  const cleanApi = String(API_URL || '').trim().replace(/\/+$/, '');
  if (/\/api$/i.test(cleanApi)) return cleanApi;
  return `${cleanApi}/api`;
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
  if (item?.tipo_prenda && String(item.tipo_prenda).trim()) {
    return String(item.tipo_prenda).trim();
  }
  const t = `${item?.nombre || ''} ${item?.descripcion || ''} ${item?.categoria || ''}`.toLowerCase();
  if (t.includes('saco') && t.includes('sin capota')) return 'Saco sin capota';
  if (t.includes('saco')) return 'Saco con capota';
  if (t.includes('rompe')) return 'Rompevientos';
  if (t.includes('impermeable')) return 'Impermeable';
  if (t.includes('invierno')) return 'Invierno';
  return 'Beisbolera';
};

const buildImagePart = (pickedPhoto) => {
  if (!pickedPhoto?.uri) return null;
  const rawUri = String(pickedPhoto.uri).trim();
  const cleanName = String(pickedPhoto.fileName || '').trim();
  const uriParts = rawUri.split('/');
  const fallbackName =
    uriParts[uriParts.length - 1]?.split('?')[0] || `prenda_${Date.now()}.jpg`;
  const fileName = cleanName || (fallbackName.includes('.') ? fallbackName : `${fallbackName}.jpg`);

  const extMatch = /\.(\w+)$/.exec(fileName.toLowerCase());
  const ext = extMatch ? extMatch[1] : 'jpg';
  const mimeType =
    pickedPhoto.mimeType && String(pickedPhoto.mimeType).startsWith('image/')
      ? String(pickedPhoto.mimeType)
      : ext === 'png'
      ? 'image/png'
      : ext === 'webp'
      ? 'image/webp'
      : ext === 'gif'
      ? 'image/gif'
      : 'image/jpeg';

  return {
    uri: rawUri,
    name: fileName,
    type: mimeType,
  };
};

export default function ProductsScreen({ isAdmin, user }) {
  const [products, setProducts] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generoFilter, setGeneroFilter] = useState('Todos');
  const [tipoFilter, setTipoFilter] = useState(null);
  const [brokenImages, setBrokenImages] = useState({});

  // Modal crear / editar producto
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [costoUnitario, setCostoUnitario] = useState('0');
  const [talla, setTalla] = useState('M');
  const [color, setColor] = useState('Negro');
  const [categoria, setCategoria] = useState('Hombre');
  const [tipoPrenda, setTipoPrenda] = useState('Beisbolera');
  const [stockInicial, setStockInicial] = useState('10');
  const [stockMinimo, setStockMinimo] = useState('5');
  const [imageMode, setImageMode] = useState('gallery');
  const [imageUrl, setImageUrl] = useState('');
  const [pickedPhoto, setPickedPhoto] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);

  const [detailProduct, setDetailProduct] = useState(null);
  const [detailSize, setDetailSize] = useState('M');

  const [bagItems, setBagItems] = useState([]);
  const [bagModalOpen, setBagModalOpen] = useState(false);
  const [clienteNombre, setClienteNombre] = useState(user?.name || '');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [submittingBag, setSubmittingBag] = useState(false);
  const [lastCodes, setLastCodes] = useState([]);

  useEffect(() => {
    if (user?.name && !clienteNombre) setClienteNombre(user.name);
  }, [user, clienteNombre]);

  const loadProducts = useCallback(async () => {
    try {
      const [prodRes, invRes] = await Promise.all([
        getProducts().catch(() => []),
        getInventarios().catch(() => []),
      ]);
      const pList = Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
      const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];
      setProducts(pList);
      setInventarios(iList);
      setBrokenImages({});
    } catch (err) {
      Alert.alert('Error al cargar productos', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetFormFields = () => {
    setEditingProduct(null);
    setNombre('');
    setDescripcion('');
    setPrecio('');
    setCostoUnitario('0');
    setTalla('M');
    setColor('Negro');
    setCategoria('Hombre');
    setTipoPrenda('Beisbolera');
    setStockInicial('10');
    setStockMinimo('5');
    setImageMode('gallery');
    setImageUrl('');
    setPickedPhoto(null);
  };

  const getStockForProduct = useCallback(
    (prod) => {
      const pid = String(prod?.id ?? prod?.id_producto ?? '');
      const match = inventarios.find(
        (inv) =>
          String(inv.id_producto ?? inv.product_id ?? '') === pid ||
          (prod?.nombre &&
            String(inv.nombre || '').trim().toLowerCase() ===
              String(prod.nombre).trim().toLowerCase())
      );
      const invQty = match ? Number(match.cantidad ?? match.stock ?? NaN) : NaN;
      const prodQty =
        prod?.stock != null
          ? Number(prod.stock)
          : prod?.cantidad != null
          ? Number(prod.cantidad)
          : NaN;

      if (!Number.isNaN(invQty) && invQty > 0) return invQty;
      if (!Number.isNaN(prodQty) && prodQty > 0) return prodQty;
      if (!Number.isNaN(invQty)) return invQty;
      if (!Number.isNaN(prodQty)) return prodQty;
      return null;
    },
    [inventarios]
  );

  const openEditForm = (item) => {
    const existingImg =
      item?.imagen || item?.imagen_url || item?.foto || item?.image || '';
    const stockMatch = getStockForProduct(item);
    setEditingProduct(item);
    setNombre(String(item?.nombre || ''));
    setDescripcion(String(item?.descripcion || ''));
    setPrecio(item?.precio != null ? String(item.precio) : '');
    setCostoUnitario(
      item?.costo != null
        ? String(item.costo)
        : item?.costo_unitario != null
        ? String(item.costo_unitario)
        : '0'
    );
    setTalla(item?.talla && TALLAS.includes(item.talla) ? item.talla : 'M');
    setColor(String(item?.color || 'Negro'));
    setCategoria(
      item?.categoria && GENEROS.includes(item.categoria) ? item.categoria : 'Hombre'
    );
    setTipoPrenda(detectTipoPrenda(item));
    setStockInicial(
      item?.stock != null
        ? String(item.stock)
        : stockMatch != null
        ? String(stockMatch)
        : '10'
    );
    setStockMinimo(
      item?.stock_minimo != null ? String(item.stock_minimo) : '5'
    );
    setPickedPhoto(null);
    if (/^https?:\/\//i.test(existingImg)) {
      setImageMode('url');
      setImageUrl(existingImg);
    } else {
      setImageMode('gallery');
      setImageUrl(existingImg);
    }
    setShowForm(true);
  };

  const handlePickFromGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permiso requerido',
          'Permite el acceso a la galería para seleccionar la foto de la prenda.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uriParts = String(asset.uri || '').split('/');
        const fallbackName =
          uriParts[uriParts.length - 1]?.split('?')[0] || `prenda_${Date.now()}.jpg`;
        setPickedPhoto({
          uri: asset.uri,
          fileName: asset.fileName || fallbackName,
          mimeType: asset.mimeType || 'image/jpeg',
        });
      }
    } catch (err) {
      Alert.alert('Error al abrir galería', err?.message || 'No se pudo abrir la galería.');
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const cat = String(p.categoria || p.linea || p.genero || '').toLowerCase();
      const name = String(p.nombre || '').toLowerCase();
      const tipo = detectTipoPrenda(p).toLowerCase();

      const passGenero =
        generoFilter === 'Todos' ||
        (generoFilter === 'Hombre' &&
          (cat.includes('hombre') || name.includes('hombre'))) ||
        (generoFilter === 'Mujer' &&
          (cat.includes('mujer') || name.includes('mujer')));

      const passTipo = !tipoFilter || tipo === tipoFilter.toLowerCase();

      return passGenero && passTipo;
    });
  }, [products, generoFilter, tipoFilter]);

  const syncCreatedProductStock = async (createdResponse, initialStock, minStock) => {
    const qty = Number(initialStock || 0);
    const minQty = Number(minStock || 5);
    const createdObj = createdResponse?.data || createdResponse || {};
    const createdId = createdObj?.id ?? createdObj?.id_producto ?? null;
    const createdName = String(createdObj?.nombre || nombre || '').trim().toLowerCase();

    const invRes = await getInventarios().catch(() => []);
    const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];
    const match = iList.find(
      (inv) =>
        (createdId &&
          String(inv.id_producto ?? inv.product_id ?? '') === String(createdId)) ||
        (createdName && String(inv.nombre || '').trim().toLowerCase() === createdName)
    );

    if (match && typeof updateInventario === 'function') {
      const invId = match.id ?? match.id_inventario;
      const currentInvQty = Number(match.cantidad ?? match.stock ?? 0);
      if (qty > 0 && currentInvQty === 0) {
        await updateInventario(invId, {
          cantidad: qty,
          stock: qty,
          stock_minimo: minQty,
          estado: qty <= minQty ? 'Stock Bajo' : 'Disponible',
        }).catch(() => null);
      }
    }
  };

  const extractTokenForFetch = () => {
    try {
      const rawUser = global?.authUser || null;
      if (rawUser?.token) return String(rawUser.token).replace(/^Bearer\s+/i, '').trim();
    } catch {
      // ignorar
    }
    return '';
  };

  const updateExistingProductRequest = async (pid, payload, imagePart) => {
    const apiBase = getCleanApiBase();
    const url = `${apiBase}/products/${pid}`;
    const token = extractTokenForFetch();
    const headers = {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    if (imagePart) {
      const fd = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, String(v));
      });
      fd.append('imagen', imagePart);
      fd.append('_method', 'PUT');

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstVal = data?.errors ? Object.values(data.errors).flat()[0] : null;
        throw new Error(firstVal || data?.message || 'No se pudo actualizar el producto.');
      }
      return data;
    }

    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const firstVal = data?.errors ? Object.values(data.errors).flat()[0] : null;
      throw new Error(firstVal || data?.message || 'No se pudo actualizar el producto.');
    }
    return data;
  };

  const handleSaveProduct = async () => {
    if (!nombre.trim() || !precio) {
      Alert.alert('Campos requeridos', 'Ingresa nombre y precio de venta.');
      return;
    }

    setSavingProduct(true);
    try {
      const stockNum = Number(stockInicial || 0);
      const minNum = Number(stockMinimo || 5);
      const isEditing = Boolean(editingProduct);
      const pid = editingProduct?.id ?? editingProduct?.id_producto;

      const basePayload = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        precio: Number(precio),
        costo: Number(costoUnitario || 0),
        costo_unitario: Number(costoUnitario || 0),
        talla,
        color: color.trim() || null,
        categoria,
        tipo_prenda: tipoPrenda,
        linea: categoria,
        stock: stockNum,
        cantidad: stockNum,
        stock_minimo: minNum,
      };

      if (isEditing && pid) {
        const imagePart =
          imageMode === 'gallery' && pickedPhoto?.uri
            ? buildImagePart(pickedPhoto)
            : null;
        const jsonWithUrl =
          !imagePart && imageMode === 'url' && imageUrl.trim()
            ? {
                ...basePayload,
                imagen: imageUrl.trim(),
                imagen_url: imageUrl.trim(),
              }
            : basePayload;

        await updateExistingProductRequest(pid, jsonWithUrl, imagePart);
        Alert.alert('Producto actualizado', 'Los cambios fueron guardados correctamente.');
      } else {
        let createdData = null;
        if (imageMode === 'gallery' && pickedPhoto?.uri) {
          const imagePart = buildImagePart(pickedPhoto);
          const formData = new FormData();
          Object.entries(basePayload).forEach(([k, v]) => {
            if (v !== null && v !== undefined) {
              formData.append(k, String(v));
            }
          });
          if (imagePart) {
            formData.append('imagen', imagePart);
          }
          createdData = await createProduct(formData);
        } else {
          const finalImage = imageUrl.trim() || null;
          createdData = await createProduct({
            ...basePayload,
            imagen: finalImage,
            imagen_url: finalImage,
          });
        }
        await syncCreatedProductStock(createdData, stockNum, minNum);
        Alert.alert(
          'Producto guardado',
          'La prenda y su stock inicial fueron registrados.'
        );
      }

      resetFormFields();
      setShowForm(false);
      await loadProducts();
    } catch (err) {
      Alert.alert(
        'Error al guardar producto',
        err?.message || 'No se pudo guardar el producto.'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const deleteLinkedInventory = async (pid, prodName) => {
    const cleanName = String(prodName || '').trim().toLowerCase();
    const matched = inventarios.filter((inv) => {
      const sameId =
        pid != null &&
        String(inv.id_producto ?? inv.product_id ?? '') === String(pid);
      const sameName =
        cleanName && String(inv.nombre || '').trim().toLowerCase() === cleanName;
      return sameId || sameName;
    });

    for (const inv of matched) {
      const invId = inv.id ?? inv.id_inventario;
      if (invId && typeof deleteInventario === 'function') {
        await deleteInventario(invId).catch(() => null);
      }
    }
  };

  const handleDeleteProduct = (item) => {
    const pid = item?.id ?? item?.id_producto;
    if (!pid) return;

    Alert.alert(
      'Eliminar producto',
      `¿Seguro que deseas eliminar "${item?.nombre || 'este producto'}" y su registro en inventario?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProduct(pid);
              await deleteLinkedInventory(pid, item?.nombre);
              setProducts((prev) =>
                prev.filter((p) => String(p.id ?? p.id_producto) !== String(pid))
              );
              setInventarios((prev) =>
                prev.filter(
                  (inv) =>
                    String(inv.id_producto ?? inv.product_id) !== String(pid) &&
                    String(inv.nombre || '').trim().toLowerCase() !==
                      String(item?.nombre || '').trim().toLowerCase()
                )
              );
              Alert.alert('Eliminado', 'El producto y su inventario fueron eliminados.');
              await loadProducts();
            } catch (err) {
              Alert.alert('Error al eliminar', err.message);
            }
          },
        },
      ]
    );
  };

  const addToBag = (prod, chosenSize) => {
    const pid = prod.id ?? prod.id_producto;
    const tallaFinal = chosenSize || prod.talla || 'M';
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
          nombre: prod.nombre,
          precio: Number(prod.precio || 0),
          talla: tallaFinal,
          color: prod.color || 'Estándar',
          cantidad: 1,
        },
      ];
    });
    setDetailProduct(null);
  };

  const updateBagQty = (productId, tallaItem, delta) => {
    setBagItems((prev) =>
      prev
        .map((item) =>
          String(item.productId) === String(productId) && item.talla === tallaItem
            ? { ...item, cantidad: item.cantidad + delta }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
  };

  const totalBagUnits = bagItems.reduce((acc, item) => acc + item.cantidad, 0);
  const totalBagCOP = bagItems.reduce((acc, item) => acc + item.cantidad * item.precio, 0);

  const handleCheckoutBag = async () => {
    if (bagItems.length === 0) {
      Alert.alert('Bolsa vacía', 'Agrega al menos una prenda a la bolsa.');
      return;
    }
    if (!clienteNombre.trim() || !telefono.trim() || !direccion.trim()) {
      Alert.alert('Datos requeridos', 'Completa nombre, teléfono y dirección en Bogotá.');
      return;
    }

    setSubmittingBag(true);
    try {
      const createdCodes = [];
      for (let i = 0; i < bagItems.length; i++) {
        const item = bagItems[i];
        const fallbackCode = `JC-${Date.now().toString().slice(-6)}-${i + 1}`;
        const res = await createPedido({
          id_producto: item.productId || null,
          nombre_producto: item.nombre,
          talla: item.talla,
          color: item.color,
          cantidad: item.cantidad,
          nombre_cliente: clienteNombre.trim(),
          telefono: telefono.trim(),
          direccion: direccion.trim(),
          email_cliente: user?.email || null,
          codigo_registro: fallbackCode,
          descontar_stock: true,
        });

        const invMatch = inventarios.find(
          (inv) =>
            String(inv.id_producto ?? inv.product_id ?? '') === String(item.productId ?? '') ||
            String(inv.nombre || '').trim().toLowerCase() ===
              String(item.nombre || '').trim().toLowerCase()
        );
        if (invMatch && typeof updateInventario === 'function') {
          const invId = invMatch.id ?? invMatch.id_inventario;
          const nextStock = Math.max(
            0,
            Number(invMatch.cantidad ?? invMatch.stock ?? 0) - item.cantidad
          );
          await updateInventario(invId, {
            cantidad: nextStock,
            stock: nextStock,
          }).catch(() => null);
        }

        createdCodes.push({
          producto: item.nombre,
          codigo: res?.codigo_registro || res?.data?.codigo_registro || fallbackCode,
        });
      }

      setLastCodes(createdCodes);
      setBagItems([]);
      setTelefono('');
      setDireccion('');
      loadProducts();
      Alert.alert(
        'Pedido desde Bolsa Creado',
        `Códigos generados: ${createdCodes.map((c) => c.codigo).join(', ')}`
      );
    } catch (err) {
      Alert.alert('Error al procesar bolsa', err.message);
    } finally {
      setSubmittingBag(false);
    }
  };

  const previewUri =
    imageMode === 'gallery' && pickedPhoto?.uri
      ? pickedPhoto.uri
      : resolveProductImageUri(imageUrl || editingProduct);

  const closeProductModal = () => {
    if (savingProduct) return;
    resetFormFields();
    setShowForm(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.filterRow}>
          {['Todos', 'Hombre', 'Mujer'].map((g) => {
            const active =
              g === 'Todos'
                ? generoFilter === 'Todos' && !tipoFilter
                : generoFilter === g;
            return (
              <TouchableOpacity
                key={g}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => {
                  setGeneroFilter(g);
                  if (g === 'Todos') setTipoFilter(null);
                }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {g}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.bagBtn} onPress={() => setBagModalOpen(true)}>
          <Text style={styles.btnText}>🛒 Bolsa ({totalBagUnits})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tipoWrap}>
        {TIPOS_PRENDA.map((tp) => {
          const active = tipoFilter === tp;
          return (
            <TouchableOpacity
              key={tp}
              style={[styles.tipoChip, active && styles.filterChipActive]}
              onPress={() => setTipoFilter((prev) => (prev === tp ? null : tp))}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tp}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isAdmin && (
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            resetFormFields();
            setShowForm(true);
          }}
        >
          <Text style={styles.btnText}>+ Nuevo Producto e Inventario</Text>
        </TouchableOpacity>
      )}

      {loading ? (
        <ActivityIndicator size="large" color={JC_COLORS.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item, idx) => String(item.id ?? item.id_producto ?? idx)}
          ListEmptyComponent={
            <Text style={styles.empty}>No hay productos para este filtro.</Text>
          }
          renderItem={({ item, idx }) => {
            const keyId = String(item.id ?? item.id_producto ?? idx);
            const imgUri = resolveProductImageUri(item);
            const isBroken = Boolean(brokenImages[keyId]);
            const tipo = detectTipoPrenda(item);
            const stockDisp = getStockForProduct(item);
            const linea = item.categoria || item.linea || 'General';

            return (
              <View style={styles.card}>
                {Boolean(imgUri) && !isBroken && (
                  <Image
                    source={{ uri: imgUri }}
                    style={styles.cardImg}
                    resizeMode="cover"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [keyId]: true }))
                    }
                  />
                )}
                <Text style={styles.title}>{item.nombre}</Text>

                <View style={styles.verticalInfo}>
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaBold}>Tipo de prenda: </Text>
                    {tipo} · <Text style={styles.metaBold}>Línea: </Text>
                    {linea}
                  </Text>
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaBold}>Talla: </Text>
                    {item.talla || '—'} · <Text style={styles.metaBold}>Color: </Text>
                    {item.color || '—'}
                  </Text>
                  {Boolean(item.descripcion) && (
                    <Text style={styles.metaLine}>
                      <Text style={styles.metaBold}>Detalle: </Text>
                      {item.descripcion}
                    </Text>
                  )}
                  {stockDisp !== null && (
                    <Text style={styles.metaLine}>
                      <Text style={styles.metaBold}>Stock disponible: </Text>
                      {stockDisp} unidades
                    </Text>
                  )}
                </View>

                <Text style={styles.price}>
                  ${Number(item.precio || 0).toLocaleString('es-CO')} COP
                </Text>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => {
                      setDetailProduct(item);
                      setDetailSize(
                        item?.talla && TALLAS.includes(item.talla) ? item.talla : 'M'
                      );
                    }}
                  >
                    <Text style={styles.smallText}>👁 Detalles</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.addBagBtn}
                    onPress={() => addToBag(item, item.talla || 'M')}
                  >
                    <Text style={styles.smallText}>+ Bolsa</Text>
                  </TouchableOpacity>

                  {isAdmin && (
                    <>
                      <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() => openEditForm(item)}
                      >
                        <Text style={styles.smallText}>Editar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.delBtn}
                        onPress={() => handleDeleteProduct(item)}
                      >
                        <Text style={styles.smallText}>Eliminar</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Pantalla emergente Crear / Editar Producto */}
      <Modal
        visible={showForm && isAdmin}
        animationType="slide"
        transparent
        onRequestClose={closeProductModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.popupCard}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle} numberOfLines={1}>
                {editingProduct
                  ? `✏️ Editando: ${editingProduct.nombre}`
                  : '➕ Registrar Nuevo Producto'}
              </Text>
              <TouchableOpacity disabled={savingProduct} onPress={closeProductModal}>
                <Text style={styles.closeText}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.popupBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.label}>Nombre del producto *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Saco con Capota Negro"
                placeholderTextColor={JC_COLORS.placeholder}
                value={nombre}
                onChangeText={setNombre}
              />

              <Text style={styles.label}>Tipo de prenda (Chaqueta / Saco) *</Text>
              <View style={styles.chipsWrap}>
                {TIPOS_PRENDA.map((tp) => (
                  <TouchableOpacity
                    key={tp}
                    style={[styles.smallChip, tipoPrenda === tp && styles.smallChipActive]}
                    onPress={() => setTipoPrenda(tp)}
                  >
                    <Text
                      style={[
                        styles.smallChipText,
                        tipoPrenda === tp && styles.smallChipTextActive,
                      ]}
                    >
                      {tp}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Descripción / Material</Text>
              <TextInput
                style={styles.input}
                placeholder="Algodón perchado, antifluidos, etc."
                placeholderTextColor={JC_COLORS.placeholder}
                value={descripcion}
                onChangeText={setDescripcion}
              />

              <Text style={styles.label}>Precio venta (COP) * y Costo unitario</Text>
              <View style={styles.row2}>
                <TextInput
                  style={[styles.input, styles.half]}
                  placeholder="Precio venta *"
                  placeholderTextColor={JC_COLORS.placeholder}
                  keyboardType="numeric"
                  value={precio}
                  onChangeText={setPrecio}
                />
                <TextInput
                  style={[styles.input, styles.half]}
                  placeholder="Costo unitario"
                  placeholderTextColor={JC_COLORS.placeholder}
                  keyboardType="numeric"
                  value={costoUnitario}
                  onChangeText={setCostoUnitario}
                />
              </View>

              <Text style={styles.label}>Línea / Categoría</Text>
              <View style={styles.row2}>
                {GENEROS.map((gen) => (
                  <TouchableOpacity
                    key={gen}
                    style={[styles.choiceBtn, categoria === gen && styles.choiceBtnActive]}
                    onPress={() => setCategoria(gen)}
                  >
                    <Text
                      style={[styles.choiceText, categoria === gen && styles.choiceTextActive]}
                    >
                      {gen}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Talla</Text>
              <View style={styles.chipsWrap}>
                {TALLAS.map((sz) => (
                  <TouchableOpacity
                    key={sz}
                    style={[styles.smallChip, talla === sz && styles.smallChipActive]}
                    onPress={() => setTalla(sz)}
                  >
                    <Text
                      style={[styles.smallChipText, talla === sz && styles.smallChipTextActive]}
                    >
                      {sz}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Color, Stock y Stock mínimo</Text>
              <TextInput
                style={styles.input}
                placeholder="Color (Ej. Negro)"
                placeholderTextColor={JC_COLORS.placeholder}
                value={color}
                onChangeText={setColor}
              />
              <View style={styles.row2}>
                <TextInput
                  style={[styles.input, styles.half]}
                  placeholder="Stock"
                  placeholderTextColor={JC_COLORS.placeholder}
                  keyboardType="numeric"
                  value={stockInicial}
                  onChangeText={setStockInicial}
                />
                <TextInput
                  style={[styles.input, styles.half]}
                  placeholder="Stock mínimo"
                  placeholderTextColor={JC_COLORS.placeholder}
                  keyboardType="numeric"
                  value={stockMinimo}
                  onChangeText={setStockMinimo}
                />
              </View>

              <Text style={styles.label}>
                {editingProduct ? 'Cambiar foto del producto' : 'Foto del producto'}
              </Text>
              <View style={styles.row2}>
                <TouchableOpacity
                  style={[styles.choiceBtn, imageMode === 'gallery' && styles.choiceBtnActive]}
                  onPress={() => setImageMode('gallery')}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      imageMode === 'gallery' && styles.choiceTextActive,
                    ]}
                  >
                    Subir desde Galería
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.choiceBtn, imageMode === 'url' && styles.choiceBtnActive]}
                  onPress={() => setImageMode('url')}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      imageMode === 'url' && styles.choiceTextActive,
                    ]}
                  >
                    Enlace / URL
                  </Text>
                </TouchableOpacity>
              </View>

              {imageMode === 'gallery' ? (
                <TouchableOpacity style={styles.galleryBtn} onPress={handlePickFromGallery}>
                  <Text style={styles.galleryBtnText}>
                    {pickedPhoto
                      ? `Nueva foto: ${pickedPhoto.fileName}`
                      : editingProduct
                      ? '📷 Cambiar Foto de la Galería'
                      : '📷 Seleccionar Foto de la Galería'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TextInput
                  style={styles.input}
                  placeholder="https://... o ruta de imagen"
                  placeholderTextColor={JC_COLORS.placeholder}
                  autoCapitalize="none"
                  value={imageUrl}
                  onChangeText={setImageUrl}
                />
              )}

              {Boolean(previewUri) && (
                <Image
                  source={{ uri: previewUri }}
                  style={styles.previewImg}
                  resizeMode="cover"
                />
              )}

              <View style={styles.popupFooterRow}>
                <TouchableOpacity
                  style={styles.cancelPopupBtn}
                  disabled={savingProduct}
                  onPress={closeProductModal}
                >
                  <Text style={styles.btnText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveProduct}
                  disabled={savingProduct}
                >
                  {savingProduct ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.btnText}>
                      {editingProduct ? 'Guardar Cambios' : 'Guardar Producto'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(detailProduct)}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailModalCard}>
            <View style={styles.detailModalHeader}>
              <Text style={styles.detailModalHeaderTitle} numberOfLines={1}>
                🧥 {detailProduct?.nombre}
              </Text>
              <TouchableOpacity onPress={() => setDetailProduct(null)}>
                <Text style={styles.detailCloseText}>✕ Cerrar</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {Boolean(resolveProductImageUri(detailProduct)) && (
                <Image
                  source={{ uri: resolveProductImageUri(detailProduct) }}
                  style={styles.detailModalImg}
                  resizeMode="cover"
                />
              )}

              <Text style={styles.detailProdName}>{detailProduct?.nombre}</Text>
              <Text style={styles.muted}>
                {detailProduct?.descripcion || 'Confección especializada JacketsCorp'}
              </Text>

              <View style={styles.priceBox}>
                <Text style={styles.muted}>Valor unitario</Text>
                <Text style={styles.priceBoxVal}>
                  ${Number(detailProduct?.precio || 0).toLocaleString('es-CO')} COP
                </Text>
                <Text style={styles.bogotaText}>🚚 Envío asegurado en Bogotá</Text>
              </View>

              <Text style={styles.label}>Selecciona tu talla:</Text>
              <View style={styles.chipsWrap}>
                {TALLAS.map((sz) => (
                  <TouchableOpacity
                    key={sz}
                    style={[styles.smallChip, detailSize === sz && styles.smallChipActive]}
                    onPress={() => setDetailSize(sz)}
                  >
                    <Text
                      style={[
                        styles.smallChipText,
                        detailSize === sz && styles.smallChipTextActive,
                      ]}
                    >
                      {sz}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.label, { marginTop: 8 }]}>Especificaciones Técnicas</Text>
              <View style={styles.verticalInfo}>
                <Text style={styles.metaLine}>✔ Referencia: {detailProduct?.nombre}</Text>
                <Text style={styles.metaLine}>
                  ✔ Tipo de prenda: {detectTipoPrenda(detailProduct)}
                </Text>
                <Text style={styles.metaLine}>
                  ✔ Talla seleccionada: {detailSize} · Color:{' '}
                  {detailProduct?.color || 'Clásico'}
                </Text>
                <Text style={styles.metaLine}>
                  ✔ Garantía de confección JacketsCorp · Bogotá
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.detailsBtn,
                  { marginTop: 14, paddingVertical: 12, alignItems: 'center' },
                ]}
                onPress={() => addToBag(detailProduct, detailSize)}
              >
                <Text style={styles.btnText}>🛒 Agregar a la Bolsa</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={bagModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setBagModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>Mi Bolsa de Compras ({totalBagUnits})</Text>
              <TouchableOpacity onPress={() => setBagModalOpen(false)}>
                <Text style={styles.closeText}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            {bagItems.length === 0 ? (
              <Text style={styles.muted}>Tu bolsa está vacía.</Text>
            ) : (
              bagItems.map((it) => (
                <View key={`${it.productId}-${it.talla}`} style={styles.bagRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bagItemName}>{it.nombre}</Text>
                    <Text style={styles.muted}>
                      Talla {it.talla} · ${it.precio.toLocaleString('es-CO')} c/u
                    </Text>
                  </View>
                  <View style={styles.qtyControls}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => updateBagQty(it.productId, it.talla, -1)}
                    >
                      <Text style={styles.qtyText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyNum}>{it.cantidad}</Text>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => updateBagQty(it.productId, it.talla, 1)}
                    >
                      <Text style={styles.qtyText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}

            <Text style={styles.bagTotal}>
              Total Bolsa: ${totalBagCOP.toLocaleString('es-CO')} COP · Envío en Bogotá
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
              placeholder="Teléfono de contacto *"
              placeholderTextColor={JC_COLORS.placeholder}
              keyboardType="phone-pad"
              value={telefono}
              onChangeText={setTelefono}
            />
            <TextInput
              style={styles.input}
              placeholder="Dirección de envío en Bogotá *"
              placeholderTextColor={JC_COLORS.placeholder}
              value={direccion}
              onChangeText={setDireccion}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleCheckoutBag}
              disabled={submittingBag}
            >
              <Text style={styles.btnText}>
                {submittingBag ? 'Generando Pedidos...' : 'Confirmar Pedido de Bolsa'}
              </Text>
            </TouchableOpacity>

            {lastCodes.length > 0 && (
              <View style={styles.codesBox}>
                <Text style={styles.codesTitle}>Códigos de Registro Generados:</Text>
                {lastCodes.map((c, idx) => (
                  <Text key={idx} style={styles.codeLine}>
                    • {c.producto}: {c.codigo}
                  </Text>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: JC_SPACING.md,
    backgroundColor: JC_COLORS.bgApp,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 5,
    flexShrink: 1,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JC_RADIUS.pill,
    backgroundColor: JC_COLORS.white,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  tipoWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  tipoChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: JC_RADIUS.pill,
    backgroundColor: JC_COLORS.white,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  filterChipActive: {
    backgroundColor: '#002D62',
    borderColor: '#002D62',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  filterTextActive: {
    color: JC_COLORS.white,
  },
  bagBtn: {
    backgroundColor: JC_COLORS.primaryDark,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm + 2,
    borderBottomWidth: 2,
    borderBottomColor: JC_COLORS.accentRed,
    flexShrink: 0,
  },
  addBtn: {
    backgroundColor: '#002D62',
    padding: 10,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: JC_COLORS.accentRed,
  },
  popupCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: 18,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  popupHeader: {
    backgroundColor: '#002D62',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  popupTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.white,
    flex: 1,
  },
  popupBody: {
    padding: 16,
  },
  popupFooterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  cancelPopupBtn: {
    flex: 1,
    backgroundColor: '#64748B',
    padding: 11,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.textSecondary,
    marginBottom: 5,
  },
  input: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: JC_COLORS.textPrimary,
    marginBottom: 8,
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  half: {
    flex: 1,
    marginBottom: 0,
  },
  choiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    alignItems: 'center',
  },
  choiceBtnActive: {
    backgroundColor: '#002D62',
    borderColor: '#002D62',
  },
  choiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  choiceTextActive: {
    color: JC_COLORS.white,
  },
  galleryBtn: {
    backgroundColor: JC_COLORS.primaryLight,
    borderWidth: 1.5,
    borderColor: '#002D62',
    borderStyle: 'dashed',
    borderRadius: JC_RADIUS.sm + 2,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  galleryBtnText: {
    color: JC_COLORS.primaryDark,
    fontWeight: '800',
    fontSize: 12,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  smallChipActive: {
    backgroundColor: '#002D62',
    borderColor: '#002D62',
  },
  smallChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  smallChipTextActive: {
    color: JC_COLORS.white,
  },
  previewImg: {
    width: '100%',
    height: 140,
    borderRadius: JC_RADIUS.sm + 2,
    marginBottom: 8,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: JC_COLORS.success,
    padding: 11,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  empty: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    marginTop: 25,
    fontSize: 13,
  },
  card: {
    backgroundColor: JC_COLORS.white,
    padding: 14,
    borderRadius: JC_RADIUS.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 10,
    elevation: 1,
  },
  cardImg: {
    width: '100%',
    height: 165,
    borderRadius: JC_RADIUS.sm + 2,
    marginBottom: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.textPrimary,
    marginBottom: 6,
  },
  verticalInfo: {
    gap: 4,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  metaLine: {
    fontSize: 12,
    color: JC_COLORS.textPrimary,
    lineHeight: 17,
  },
  metaBold: {
    fontWeight: '800',
    color: '#002D62',
  },
  price: {
    fontSize: 15,
    fontWeight: '900',
    color: '#002D62',
    marginTop: 8,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  detailsBtn: {
    backgroundColor: '#002D62',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  addBagBtn: {
    backgroundColor: JC_COLORS.success,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  editBtn: {
    backgroundColor: '#1971C2',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  delBtn: {
    backgroundColor: JC_COLORS.accentRed,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  smallText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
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
  },
  detailCloseText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  detailModalImg: {
    width: '100%',
    height: 190,
    borderRadius: JC_RADIUS.md,
    marginBottom: 10,
  },
  detailProdName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
  },
  priceBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: JC_RADIUS.md,
    padding: 10,
    marginVertical: 10,
  },
  priceBoxVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#002D62',
  },
  bogotaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 2,
  },
  modalCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.lg,
    padding: 16,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: JC_COLORS.accentRed,
  },
  bagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: JC_COLORS.surfaceSoft,
  },
  bagItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: {
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  qtyNum: {
    fontWeight: '700',
    fontSize: 13,
    color: JC_COLORS.textPrimary,
  },
  bagTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#002D62',
    marginVertical: 10,
  },
  muted: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
  },
  codesBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: JC_RADIUS.sm + 2,
    backgroundColor: JC_COLORS.successBg,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  codesTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.success,
    marginBottom: 4,
  },
  codeLine: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
});