"use client";

// Íconos del sistema: Phosphor Icons (licencia MIT), estilo relleno,
// como los íconos sólidos de la imagen de referencia.
import {
  BeerBottle, CashRegister, ChartLineUp, Factory, Gear, HandCoins, House,
  Money, Package, Storefront, Truck, Warning, type Icon,
} from "@phosphor-icons/react";

type P = { className?: string; peso?: "fill" | "duotone" | "regular" | "bold" };

const crear = (I: Icon) => {
  const C = ({ className, peso = "fill" }: P) => <I className={className} weight={peso} aria-hidden />;
  return C;
};

export const IconoVentas = crear(Money);
export const IconoCaja = crear(CashRegister);
export const IconoCompras = crear(Truck);
export const IconoInventario = crear(Package);
export const IconoProductos = crear(BeerBottle);
export const IconoClientes = crear(Storefront);
export const IconoProveedores = crear(Factory);
export const IconoCartera = crear(HandCoins);
export const IconoAlertas = crear(Warning);
export const IconoReportes = crear(ChartLineUp);
export const IconoAjustes = crear(Gear);
export const IconoInicio = crear(House);
