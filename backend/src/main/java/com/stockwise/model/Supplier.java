package com.stockwise.model;

public class Supplier {

    private int supplierId;
    private String supplierName;
    private String phone;
    private String address;

    // Constructor for creating a new supplier
    public Supplier(String supplierName, String phone, String address) {
        setSupplierName(supplierName);
        this.phone = phone;
        this.address = address;
    }

    // Constructor for loading an existing supplier from MySQL
    public Supplier(int supplierId, String supplierName, String phone, String address) {
        this(supplierName, phone, address);
        this.supplierId = supplierId;
    }

    public int getSupplierId() {
        return supplierId;
    }

    public void setSupplierId(int supplierId) {
        this.supplierId = supplierId;
    }

    public String getSupplierName() {
        return supplierName;
    }

    public void setSupplierName(String supplierName) {
        if (supplierName == null || supplierName.trim().isEmpty()) {
            throw new IllegalArgumentException("Supplier name cannot be empty.");
        }
        this.supplierName = supplierName.trim();
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    @Override
    public String toString() {
        return supplierName + " (ID: " + supplierId + ")";
    }
}
