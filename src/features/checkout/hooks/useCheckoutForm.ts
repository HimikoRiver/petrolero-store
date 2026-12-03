"use client";

import { useEffect, useRef, useState } from "react";
import type { DeliveryAddress } from "@/features/account/data/accountDetails";

export type CheckoutContact = {
  recipient: string; phone: string; city: string; street: string;
  apartment: string; postalCode: string; note: string;
};

const blank = (name = ""): CheckoutContact => ({
  recipient: name, phone: "", city: "", street: "", apartment: "", postalCode: "", note: "",
});

function fromAddress(address: DeliveryAddress): Omit<CheckoutContact, "note"> {
  return {
    recipient: address.recipient, phone: address.phone, city: address.city,
    street: address.street, apartment: address.apartment ?? "", postalCode: address.postalCode ?? "",
  };
}

// The owning checkout component is keyed by user ID, so a change of identity
// discards this state synchronously, including any pending address request.
export default function useCheckoutForm(owner: { id: string; name: string } | null) {
  const [form, setForm] = useState<CheckoutContact>(() => blank(owner?.name));
  const [addresses, setAddresses] = useState<DeliveryAddress[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  const edited = useRef(false);
  const ownerId = owner?.id;

  useEffect(() => {
    if (!ownerId) return;
    const abort = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/api/account/addresses", { cache: "no-store", signal: abort.signal });
        if (!response.ok) return;
        const result: { addresses: DeliveryAddress[] } = await response.json();
        if (abort.signal.aborted) return;
        setAddresses(result.addresses);
        const chosen = result.addresses.find(address => address.isDefault) ?? result.addresses[0];
        // A slow address response must not overwrite contact details already typed.
        if (chosen && !edited.current) {
          setSelectedAddress(chosen.id);
          setForm(current => ({ ...current, ...fromAddress(chosen) }));
        }
      } catch { /* Saved addresses are optional; manual entry remains available. */ }
    };
    void load();
    return () => abort.abort();
  }, [ownerId]);

  const setField = (field: keyof CheckoutContact, value: string) => {
    edited.current = true;
    setForm(current => ({ ...current, [field]: value }));
  };
  const applyAddress = (id: string) => {
    edited.current = true;
    setSelectedAddress(id);
    const address = addresses.find(item => item.id === id);
    setForm(current => ({ ...current, ...(address ? fromAddress(address) : blank(owner?.name)), note: current.note }));
  };
  return { form, addresses, selectedAddress, setField, applyAddress };
}
