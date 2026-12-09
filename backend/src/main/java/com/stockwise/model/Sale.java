package com.stockwise.model;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class Sale {

    private int saleId;
    private LocalDateTime saleDate;
    private List<SaleItem> items; // Collection + Composition: Sale HAS-MANY SaleItems
    private Bill bill;            // Composition: Sale HAS-A Bill

    public Sale() {
        this.saleDate = LocalDateTime.now();
        this.items = new ArrayList<>();
    }

    public void addItem(SaleItem item) {
        if (item != null) {
            this.items.add(item);
        }
    }

    public double getTotalAmount() {
        double total = 0.0;
        for (SaleItem item : items) {
            total += item.getSubtotal();
        }
        return total;
    }

    public int getSaleId() {
        return saleId;
    }

    public void setSaleId(int saleId) {
        this.saleId = saleId;
    }

    public LocalDateTime getSaleDate() {
        return saleDate;
    }

    public void setSaleDate(LocalDateTime saleDate) {
        this.saleDate = saleDate;
    }

    public List<SaleItem> getItems() {
        return items;
    }

    public Bill getBill() {
        return bill;
    }

    public void setBill(Bill bill) {
        this.bill = bill;
    }
}