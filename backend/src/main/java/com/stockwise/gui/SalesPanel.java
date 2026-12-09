package com.stockwise.gui;

import com.stockwise.db.ProductDAO;
import com.stockwise.db.SalesDAO;
import com.stockwise.model.Bill;
import com.stockwise.model.Product;
import com.stockwise.model.Sale;
import com.stockwise.model.SaleItem;
import java.awt.*;
import java.awt.print.PrinterException;
import java.io.FileWriter;
import java.io.IOException;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import javax.swing.*;
import javax.swing.table.DefaultTableModel;

public class SalesPanel extends JPanel {

    private final ProductDAO productDAO = new ProductDAO();
    private final SalesDAO salesDAO = new SalesDAO();
    private final Runnable onDataChanged;

    private JComboBox<Product> cmbProduct;
    private JTextField txtQty;
    private JLabel lblTotal;
    private DefaultTableModel cartTableModel;
    private JTextArea txtBillReceipt;
    private final List<SaleItem> cartItems = new ArrayList<>(); // Collection for customer cart

    public SalesPanel(Runnable onDataChanged) {
        this.onDataChanged = onDataChanged;
        setLayout(new BorderLayout(10, 10));
        setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Left Side: Product Selection + Cart
        JPanel leftPanel = new JPanel(new BorderLayout(8, 8));

        JPanel selectPanel = new JPanel(new FlowLayout(FlowLayout.LEFT, 10, 5));
        selectPanel.setBorder(BorderFactory.createTitledBorder("1. Select Product for Sale"));
        cmbProduct = new JComboBox<>();
        cmbProduct.setPreferredSize(new Dimension(250, 28));
        txtQty = new JTextField(6);
        JButton btnAddToCart = new JButton("Add to Cart");

        selectPanel.add(new JLabel("Product:"));
        selectPanel.add(cmbProduct);
        selectPanel.add(new JLabel("Qty:"));
        selectPanel.add(txtQty);
        selectPanel.add(btnAddToCart);
        leftPanel.add(selectPanel, BorderLayout.NORTH);

        String[] cols = {"Product ID", "Product Name", "Qty", "Unit Price (Rs.)", "Subtotal (Rs.)"};
        cartTableModel = new DefaultTableModel(cols, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        JTable cartTable = new JTable(cartTableModel);
        cartTable.setRowHeight(24);
        leftPanel.add(new JScrollPane(cartTable), BorderLayout.CENTER);

        JPanel checkoutPanel = new JPanel(new FlowLayout(FlowLayout.RIGHT, 12, 8));
        lblTotal = new JLabel("Grand Total: Rs. 0.00");
        lblTotal.setFont(new Font("SansSerif", Font.BOLD, 16));
        JButton btnClear = new JButton("Clear Cart");
        JButton btnCheckout = new JButton("Complete Sale & Generate Bill");

        checkoutPanel.add(lblTotal);
        checkoutPanel.add(btnClear);
        checkoutPanel.add(btnCheckout);
        leftPanel.add(checkoutPanel, BorderLayout.SOUTH);

        // Right Side: Bill Preview & Print/Save
        JPanel rightPanel = new JPanel(new BorderLayout(8, 8));
        rightPanel.setBorder(BorderFactory.createTitledBorder("2. Generated Customer Bill"));
        rightPanel.setPreferredSize(new Dimension(420, 0));

        txtBillReceipt = new JTextArea();
        txtBillReceipt.setEditable(false);
        txtBillReceipt.setFont(new Font("Monospaced", Font.PLAIN, 12));
        txtBillReceipt.setText("Complete a sale to generate the bill here...");
        rightPanel.add(new JScrollPane(txtBillReceipt), BorderLayout.CENTER);

        JPanel billBtnPanel = new JPanel(new FlowLayout(FlowLayout.CENTER, 10, 5));
        JButton btnPrintBill = new JButton("Print / Save as PDF");
        JButton btnSaveTxt = new JButton("Save Bill (.txt)");
        billBtnPanel.add(btnPrintBill);
        billBtnPanel.add(btnSaveTxt);
        rightPanel.add(billBtnPanel, BorderLayout.SOUTH);

        add(leftPanel, BorderLayout.CENTER);
        add(rightPanel, BorderLayout.EAST);

        // Listeners
        btnAddToCart.addActionListener(e -> addToCart());
        btnClear.addActionListener(e -> clearCart());
        btnCheckout.addActionListener(e -> completeSale());
        btnPrintBill.addActionListener(e -> printBill());
        btnSaveTxt.addActionListener(e -> saveBillToFile());

        refreshProducts();
    }

    public void refreshProducts() {
        try {
            cmbProduct.removeAllItems();
            for (Product p : productDAO.getAllProducts()) {
                cmbProduct.addItem(p);
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Error loading products: " + ex.getMessage());
        }
    }

    private void addToCart() {
        Product selected = (Product) cmbProduct.getSelectedItem();
        if (selected == null) {
            JOptionPane.showMessageDialog(this, "No products available.");
            return;
        }
        try {
            int qty = Integer.parseInt(txtQty.getText().trim());

            // Check how much of this product is already in the cart
            int alreadyInCart = 0;
            for (SaleItem existing : cartItems) {
                if (existing.getProduct().getProductId() == selected.getProductId()) {
                    alreadyInCart += existing.getQuantity();
                }
            }

            if (qty + alreadyInCart > selected.getQuantity()) {
                JOptionPane.showMessageDialog(
                    this,
                    "Insufficient stock. Only " + selected.getQuantity() + " units available.",
                    "Insufficient Stock",
                    JOptionPane.WARNING_MESSAGE
                );
                return;
            }

            SaleItem item = new SaleItem(selected, qty);
            cartItems.add(item);

            cartTableModel.addRow(new Object[]{
                selected.getProductId(),
                selected.getProductName(),
                qty,
                String.format("%.2f", item.getSellingPrice()),
                String.format("%.2f", item.getSubtotal())
            });

            updateTotalLabel();
            txtQty.setText("");
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Please enter a valid integer quantity.");
        } catch (IllegalArgumentException ex) {
            JOptionPane.showMessageDialog(this, ex.getMessage(), "Insufficient Stock", JOptionPane.WARNING_MESSAGE);
        }
    }

    private void updateTotalLabel() {
        double total = 0.0;
        for (SaleItem item : cartItems) {
            total += item.getSubtotal();
        }
        lblTotal.setText(String.format("Grand Total: Rs. %.2f", total));
    }

    private void completeSale() {
        if (cartItems.isEmpty()) {
            JOptionPane.showMessageDialog(this, "Cart is empty! Add products before completing sale.");
            return;
        }
        try {
            Sale sale = new Sale();
            for (SaleItem item : cartItems) {
                sale.addItem(item);
            }

            Bill bill = salesDAO.processSale(sale);
            txtBillReceipt.setText(bill.formatBillText());
            JOptionPane.showMessageDialog(this, "Sale completed & Bill #" + bill.getBillId() + " generated!");

            clearCart();
            refreshProducts();
            onDataChanged.run();
        } catch (IllegalArgumentException ex) {
            JOptionPane.showMessageDialog(this, ex.getMessage(), "Insufficient Stock", JOptionPane.WARNING_MESSAGE);
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Database error: " + ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void printBill() {
        try {
            // Opens system Print dialog (allows printing or choosing "Save as PDF")
            txtBillReceipt.print();
        } catch (PrinterException ex) {
            JOptionPane.showMessageDialog(this, "Print error: " + ex.getMessage());
        }
    }

    private void saveBillToFile() {
        JFileChooser chooser = new JFileChooser();
        chooser.setSelectedFile(new java.io.File("StockWise_Bill.txt"));
        if (chooser.showSaveDialog(this) == JFileChooser.APPROVE_OPTION) {
            try (FileWriter writer = new FileWriter(chooser.getSelectedFile())) {
                writer.write(txtBillReceipt.getText());
                JOptionPane.showMessageDialog(this, "Bill saved successfully!");
            } catch (IOException ex) {
                JOptionPane.showMessageDialog(this, "Error saving file: " + ex.getMessage());
            }
        }
    }

    private void clearCart() {
        cartItems.clear();
        cartTableModel.setRowCount(0);
        updateTotalLabel();
    }
}