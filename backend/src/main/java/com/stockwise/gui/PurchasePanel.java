package com.stockwise.gui;

import com.stockwise.db.ProductDAO;
import com.stockwise.db.PurchaseDAO;
import com.stockwise.db.SupplierDAO;
import com.stockwise.model.Product;
import com.stockwise.model.Purchase;
import com.stockwise.model.PurchaseItem;
import com.stockwise.model.Supplier;
import java.awt.*;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import javax.swing.*;
import javax.swing.table.DefaultTableModel;

public class PurchasePanel extends JPanel {

    private final ProductDAO productDAO = new ProductDAO();
    private final SupplierDAO supplierDAO = new SupplierDAO();
    private final PurchaseDAO purchaseDAO = new PurchaseDAO();
    private final Runnable onDataChanged;

    private JComboBox<Supplier> cmbSupplier;
    private JComboBox<Product> cmbProduct;
    private JTextField txtQty, txtCostPrice;
    private JLabel lblTotal;
    private DefaultTableModel cartTableModel;
    private final List<PurchaseItem> cartItems = new ArrayList<>(); // Collection for purchase cart

    public PurchasePanel(Runnable onDataChanged) {
        this.onDataChanged = onDataChanged;
        setLayout(new BorderLayout(10, 10));
        setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Top: Supplier Selection + Item Entry
        JPanel topPanel = new JPanel(new GridLayout(2, 1, 8, 8));

        JPanel supplierPanel = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 5));
        supplierPanel.setBorder(BorderFactory.createTitledBorder("1. Select Supplier"));
        cmbSupplier = new JComboBox<>();
        cmbSupplier.setPreferredSize(new Dimension(260, 28));
        JButton btnNewSupplier = new JButton("+ New Supplier");
        supplierPanel.add(new JLabel("Supplier:"));
        supplierPanel.add(cmbSupplier);
        supplierPanel.add(btnNewSupplier);

        JPanel itemPanel = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 5));
        itemPanel.setBorder(BorderFactory.createTitledBorder("2. Add Products to Purchase"));
        cmbProduct = new JComboBox<>();
        cmbProduct.setPreferredSize(new Dimension(240, 28));
        txtQty = new JTextField(6);
        txtCostPrice = new JTextField(8);
        JButton btnAddItem = new JButton("Add to Purchase");

        itemPanel.add(new JLabel("Product:"));
        itemPanel.add(cmbProduct);
        itemPanel.add(new JLabel("Qty:"));
        itemPanel.add(txtQty);
        itemPanel.add(new JLabel("Purchase Price (Rs.):"));
        itemPanel.add(txtCostPrice);
        itemPanel.add(btnAddItem);

        topPanel.add(supplierPanel);
        topPanel.add(itemPanel);
        add(topPanel, BorderLayout.NORTH);

        // Center: Purchase Cart Table
        String[] cols = {"Product ID", "Product Name", "Quantity", "Unit Cost (Rs.)", "Subtotal (Rs.)"};
        cartTableModel = new DefaultTableModel(cols, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        JTable cartTable = new JTable(cartTableModel);
        cartTable.setRowHeight(24);
        add(new JScrollPane(cartTable), BorderLayout.CENTER);

        // Bottom: Total & Confirm Button
        JPanel bottomPanel = new JPanel(new FlowLayout(FlowLayout.RIGHT, 15, 8));
        lblTotal = new JLabel("Total Purchase: Rs. 0.00");
        lblTotal.setFont(new Font("SansSerif", Font.BOLD, 16));
        JButton btnClearCart = new JButton("Clear");
        JButton btnConfirm = new JButton("Confirm Purchase & Update Stock");

        bottomPanel.add(lblTotal);
        bottomPanel.add(btnClearCart);
        bottomPanel.add(btnConfirm);
        add(bottomPanel, BorderLayout.SOUTH);

        // Listeners
        btnNewSupplier.addActionListener(e -> showAddSupplierDialog());
        btnAddItem.addActionListener(e -> addItemToCart());
        btnClearCart.addActionListener(e -> clearCart());
        btnConfirm.addActionListener(e -> confirmPurchase());

        refreshDropdowns();
    }

    public void refreshDropdowns() {
        try {
            cmbSupplier.removeAllItems();
            for (Supplier s : supplierDAO.getAllSuppliers()) {
                cmbSupplier.addItem(s);
            }
            cmbProduct.removeAllItems();
            for (Product p : productDAO.getAllProducts()) {
                cmbProduct.addItem(p);
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Error loading dropdowns: " + ex.getMessage());
        }
    }

    private void showAddSupplierDialog() {
        JTextField txtSupName = new JTextField();
        JTextField txtPhone = new JTextField();
        JTextField txtAddress = new JTextField();
        Object[] fields = {
            "Supplier Name:", txtSupName,
            "Phone:", txtPhone,
            "Address:", txtAddress
        };
        int res = JOptionPane.showConfirmDialog(this, fields, "Add New Supplier", JOptionPane.OK_CANCEL_OPTION);
        if (res == JOptionPane.OK_OPTION) {
            try {
                Supplier s = new Supplier(txtSupName.getText(), txtPhone.getText(), txtAddress.getText());
                if (supplierDAO.addSupplier(s)) {
                    refreshDropdowns();
                    cmbSupplier.setSelectedItem(s);
                    JOptionPane.showMessageDialog(this, "Supplier added!");
                }
            } catch (Exception ex) {
                JOptionPane.showMessageDialog(this, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
            }
        }
    }

    private void addItemToCart() {
        Product selectedProduct = (Product) cmbProduct.getSelectedItem();
        if (selectedProduct == null) {
            JOptionPane.showMessageDialog(this, "Please add a product first in the Products tab.");
            return;
        }
        try {
            int qty = Integer.parseInt(txtQty.getText().trim());
            double cost = Double.parseDouble(txtCostPrice.getText().trim());
            PurchaseItem item = new PurchaseItem(selectedProduct, qty, cost);
            cartItems.add(item);

            cartTableModel.addRow(new Object[]{
                selectedProduct.getProductId(),
                selectedProduct.getProductName(),
                qty,
                String.format("%.2f", cost),
                String.format("%.2f", item.getSubtotal())
            });
            updateTotalLabel();
            txtQty.setText("");
            txtCostPrice.setText("");
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Enter valid numbers for Quantity and Purchase Price.");
        } catch (IllegalArgumentException ex) {
            JOptionPane.showMessageDialog(this, ex.getMessage(), "Validation Error", JOptionPane.WARNING_MESSAGE);
        }
    }

    private void updateTotalLabel() {
        double total = 0.0;
        for (PurchaseItem item : cartItems) {
            total += item.getSubtotal();
        }
        lblTotal.setText(String.format("Total Purchase: Rs. %.2f", total));
    }

    private void confirmPurchase() {
        Supplier selectedSupplier = (Supplier) cmbSupplier.getSelectedItem();
        if (selectedSupplier == null) {
            JOptionPane.showMessageDialog(this, "Please select or add a supplier first.");
            return;
        }
        if (cartItems.isEmpty()) {
            JOptionPane.showMessageDialog(this, "Add at least one product to the purchase list.");
            return;
        }
        try {
            Purchase purchase = new Purchase(selectedSupplier);
            for (PurchaseItem item : cartItems) {
                purchase.addItem(item);
            }
            if (purchaseDAO.recordPurchase(purchase)) {
                JOptionPane.showMessageDialog(this, "Purchase recorded! Stock updated automatically.");
                clearCart();
                refreshDropdowns();
                onDataChanged.run();
            }
        } catch (Exception ex) {
            JOptionPane.showMessageDialog(this, "Purchase failed: " + ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void clearCart() {
        cartItems.clear();
        cartTableModel.setRowCount(0);
        updateTotalLabel();
    }
}