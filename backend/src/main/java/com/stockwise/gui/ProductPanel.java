package com.stockwise.gui;

import com.stockwise.db.ProductDAO;
import com.stockwise.model.Product;
import java.awt.*;
import java.sql.SQLException;
import java.util.List;
import javax.swing.*;
import javax.swing.table.DefaultTableModel;

public class ProductPanel extends JPanel {

    private final ProductDAO productDAO = new ProductDAO();
    private final Runnable onDataChanged; // Notifies Dashboard to refresh alerts

    private JTextField txtName, txtCategory, txtPrice, txtQuantity, txtMinStock, txtSearch;
    private JTable productTable;
    private DefaultTableModel tableModel;
    private int selectedProductId = -1;

    public ProductPanel(Runnable onDataChanged) {
        this.onDataChanged = onDataChanged;
        setLayout(new BorderLayout(10, 10));
        setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        // Top: Search Bar
        JPanel searchPanel = new JPanel(new FlowLayout(FlowLayout.LEFT));
        searchPanel.add(new JLabel("Search (Name or ID):"));
        txtSearch = new JTextField(20);
        JButton btnSearch = new JButton("Search");
        JButton btnShowAll = new JButton("Show All");
        searchPanel.add(txtSearch);
        searchPanel.add(btnSearch);
        searchPanel.add(btnShowAll);
        add(searchPanel, BorderLayout.NORTH);

        // Center: Product Table
        String[] columns = {"ID", "Product Name", "Category", "Price (Rs.)", "Stock Qty", "Min Stock Level"};
        tableModel = new DefaultTableModel(columns, 0) {
            @Override
            public boolean isCellEditable(int row, int column) {
                return false;
            }
        };
        productTable = new JTable(tableModel);
        productTable.setRowHeight(24);
        add(new JScrollPane(productTable), BorderLayout.CENTER);

        // Bottom: Form & Action Buttons
        JPanel bottomPanel = new JPanel(new BorderLayout(10, 10));
        JPanel formPanel = new JPanel(new GridLayout(2, 5, 8, 5));
        formPanel.setBorder(BorderFactory.createTitledBorder("Product Details"));

        formPanel.add(new JLabel("Product Name:"));
        formPanel.add(new JLabel("Category:"));
        formPanel.add(new JLabel("Price (Rs.):"));
        formPanel.add(new JLabel("Quantity:"));
        formPanel.add(new JLabel("Min Stock Level:"));

        txtName = new JTextField();
        txtCategory = new JTextField();
        txtPrice = new JTextField();
        txtQuantity = new JTextField();
        txtMinStock = new JTextField("5");

        formPanel.add(txtName);
        formPanel.add(txtCategory);
        formPanel.add(txtPrice);
        formPanel.add(txtQuantity);
        formPanel.add(txtMinStock);

        JPanel btnPanel = new JPanel(new FlowLayout(FlowLayout.CENTER, 12, 5));
        JButton btnAdd = new JButton("Add Product");
        JButton btnUpdate = new JButton("Update Selected");
        JButton btnDelete = new JButton("Delete Selected");
        JButton btnClear = new JButton("Clear Form");

        btnPanel.add(btnAdd);
        btnPanel.add(btnUpdate);
        btnPanel.add(btnDelete);
        btnPanel.add(btnClear);

        bottomPanel.add(formPanel, BorderLayout.CENTER);
        bottomPanel.add(btnPanel, BorderLayout.SOUTH);
        add(bottomPanel, BorderLayout.SOUTH);

        // Event Listeners
        btnAdd.addActionListener(e -> addProduct());
        btnUpdate.addActionListener(e -> updateProduct());
        btnDelete.addActionListener(e -> deleteProduct());
        btnClear.addActionListener(e -> clearForm());
        btnSearch.addActionListener(e -> searchProducts());
        btnShowAll.addActionListener(e -> loadProducts());

        // Populate form when a table row is clicked
        productTable.getSelectionModel().addListSelectionListener(e -> {
            int row = productTable.getSelectedRow();
            if (row >= 0) {
                selectedProductId = (int) tableModel.getValueAt(row, 0);
                txtName.setText(tableModel.getValueAt(row, 1).toString());
                txtCategory.setText(tableModel.getValueAt(row, 2).toString());
                txtPrice.setText(tableModel.getValueAt(row, 3).toString());
                txtQuantity.setText(tableModel.getValueAt(row, 4).toString());
                txtMinStock.setText(tableModel.getValueAt(row, 5).toString());
            }
        });

        loadProducts();
    }

    public void loadProducts() {
        try {
            List<Product> products = productDAO.getAllProducts();
            populateTable(products);
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Error loading products: " + ex.getMessage(), "Database Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void populateTable(List<Product> products) {
        tableModel.setRowCount(0);
        for (Product p : products) {
            tableModel.addRow(new Object[]{
                p.getProductId(),
                p.getProductName(),
                p.getCategory(),
                String.format("%.2f", p.getPrice()),
                p.getQuantity(),
                p.getMinimumStockLevel()
            });
        }
    }

    private void addProduct() {
        try {
            Product p = new Product(
                txtName.getText(),
                txtCategory.getText(),
                Double.parseDouble(txtPrice.getText().trim()),
                Integer.parseInt(txtQuantity.getText().trim()),
                Integer.parseInt(txtMinStock.getText().trim())
            );
            if (productDAO.addProduct(p)) {
                JOptionPane.showMessageDialog(this, "Product added successfully!");
                clearForm();
                loadProducts();
                onDataChanged.run();
            }
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Please enter valid numbers for Price, Quantity, and Min Stock.", "Input Error", JOptionPane.WARNING_MESSAGE);
        } catch (IllegalArgumentException | SQLException ex) {
            JOptionPane.showMessageDialog(this, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void updateProduct() {
        if (selectedProductId == -1) {
            JOptionPane.showMessageDialog(this, "Please select a product from the table first.");
            return;
        }
        try {
            Product p = new Product(
                selectedProductId,
                txtName.getText(),
                txtCategory.getText(),
                Double.parseDouble(txtPrice.getText().trim()),
                Integer.parseInt(txtQuantity.getText().trim()),
                Integer.parseInt(txtMinStock.getText().trim())
            );
            if (productDAO.updateProduct(p)) {
                JOptionPane.showMessageDialog(this, "Product updated successfully!");
                clearForm();
                loadProducts();
                onDataChanged.run();
            }
        } catch (NumberFormatException ex) {
            JOptionPane.showMessageDialog(this, "Please enter valid numbers for Price, Quantity, and Min Stock.", "Input Error", JOptionPane.WARNING_MESSAGE);
        } catch (IllegalArgumentException | SQLException ex) {
            JOptionPane.showMessageDialog(this, ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void deleteProduct() {
        if (selectedProductId == -1) {
            JOptionPane.showMessageDialog(this, "Please select a product to delete.");
            return;
        }
        int confirm = JOptionPane.showConfirmDialog(this, "Delete this product?", "Confirm Delete", JOptionPane.YES_NO_OPTION);
        if (confirm == JOptionPane.YES_OPTION) {
            try {
                if (productDAO.deleteProduct(selectedProductId)) {
                    JOptionPane.showMessageDialog(this, "Product deleted.");
                    clearForm();
                    loadProducts();
                    onDataChanged.run();
                }
            } catch (SQLException ex) {
                JOptionPane.showMessageDialog(this, "Cannot delete product (it may be linked to existing sales/purchases): " + ex.getMessage(), "Database Error", JOptionPane.ERROR_MESSAGE);
            }
        }
    }

    private void searchProducts() {
        String keyword = txtSearch.getText();
        if (keyword.trim().isEmpty()) {
            loadProducts();
            return;
        }
        try {
            populateTable(productDAO.searchProducts(keyword));
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Search error: " + ex.getMessage(), "Error", JOptionPane.ERROR_MESSAGE);
        }
    }

    private void clearForm() {
        selectedProductId = -1;
        txtName.setText("");
        txtCategory.setText("");
        txtPrice.setText("");
        txtQuantity.setText("");
        txtMinStock.setText("5");
        productTable.clearSelection();
    }
}
