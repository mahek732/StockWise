package com.stockwise.model;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

public class Bill {

    private int billId;
    private int saleId;
    private LocalDateTime billDate;
    private List<SaleItem> items; // Collection of billed items
    private double totalAmount;

    public Bill(int saleId, List<SaleItem> items, double totalAmount) {
        this.saleId = saleId;
        this.billDate = LocalDateTime.now();
        this.items = items;
        this.totalAmount = totalAmount;
    }

    public int getBillId() {
        return billId;
    }

    public void setBillId(int billId) {
        this.billId = billId;
    }

    public int getSaleId() {
        return saleId;
    }

    public LocalDateTime getBillDate() {
        return billDate;
    }

    public void setBillDate(LocalDateTime billDate) {
        this.billDate = billDate;
    }

    public List<SaleItem> getItems() {
        return items;
    }

    public double getTotalAmount() {
        return totalAmount;
    }

    // Generates a clean formatted receipt text for display, printing, or PDF export
    public String formatBillText() {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm:ss");
        StringBuilder sb = new StringBuilder();
        sb.append("==================================================\n");
        sb.append("                 STOCKWISE STORE                  \n");
        sb.append("==================================================\n");
        sb.append("Bill No   : BILL-").append(billId).append("\n");
        sb.append("Sale ID   : ").append(saleId).append("\n");
        sb.append("Date/Time : ").append(billDate.format(formatter)).append("\n");
        sb.append("--------------------------------------------------\n");
        sb.append(String.format("%-20s %5s %10s %11s\n", "Product", "Qty", "Price", "Subtotal"));
        sb.append("--------------------------------------------------\n");

        for (SaleItem item : items) {
            String name = item.getProduct().getProductName();
            if (name.length() > 19) {
                name = name.substring(0, 19);
            }
            sb.append(String.format("%-20s %5d %10.2f %11.2f\n",
                    name,
                    item.getQuantity(),
                    item.getSellingPrice(),
                    item.getSubtotal()));
        }

        sb.append("--------------------------------------------------\n");
        sb.append(String.format("SUBTOTAL    : Rs. %.2f\n", totalAmount));
        sb.append(String.format("GRAND TOTAL : Rs. %.2f\n", totalAmount));
        sb.append("==================================================\n");
        sb.append("           Thank you for shopping with us!        \n");
        sb.append("==================================================\n");
        return sb.toString();
    }
}