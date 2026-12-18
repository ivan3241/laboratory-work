// ЛР 12, вариант 11. Односвязный список с динамическими узлами.
#include <iostream>
#include <memory>
#include <new>

struct Node {
    int value;
    Node* next;
};

class List {
    Node* head = nullptr;
    Node* tail = nullptr;
    int size = 0;

public:
    List() = default;
    List(const List&) = delete;  // Узлами владеет ровно один список.
    List& operator=(const List&) = delete;

    ~List() {
        tail = nullptr;  // Хвост больше не нужен.
        while (head != nullptr) {
            Node* old = head;
            head = head->next;  // Сохраняем путь к остальным узлам.
            delete old;         // Освобождаем один узел, созданный new Node.
            old = nullptr;
        }
    }

    void append(int value) {
        Node* node = new Node{value, nullptr};  // Отдельный узел в куче.
        if (tail == nullptr) head = node;
        else tail->next = node;
        tail = node;
        ++size;
    }

    bool eraseFirst(int value) {
        Node* prev = nullptr;
        Node* cur = head;
        while (cur != nullptr && cur->value != value) {
            prev = cur;
            cur = cur->next;
        }
        if (cur == nullptr) return false;
        if (prev == nullptr) head = cur->next;
        else prev->next = cur->next;
        if (tail == cur) tail = prev;
        delete cur;  // Все ссылки списка на удаляемый узел уже заменены.
        cur = nullptr;
        --size;
        return true;
    }

    void print() const {
        std::cout << '[';
        for (const Node* p = head; p != nullptr; p = p->next) {
            if (p != head) std::cout << " -> ";
            std::cout << p->value;
        }
        std::cout << "]\n";
    }

    // Динамическая матрица из двух столбцов, один непрерывный блок.
    void printMatrix() const {
        if (size == 0) {
            std::cout << "Матрица пуста.\n";
            return;
        }
        // unique_ptr<int[]> вызовет delete[] при выходе из функции.
        std::unique_ptr<int[]> cells(new int[size * 2]);
        int row = 0;
        for (const Node* p = head; p != nullptr; p = p->next, ++row) {
            cells[2 * row] = p->value;
            cells[2 * row + 1] = p->next ? row + 1 : -1;
        }
        std::cout << "Строка | Значение | Следующая строка\n";
        for (int i = 0; i < size; ++i) {
            std::cout << i << " | " << cells[2 * i] << " | "
                      << cells[2 * i + 1] << '\n';
        }
    }
};

int main() {
    int size = 0;
    std::cout << "Число узлов (0..1000000): ";
    if (!(std::cin >> size) || size < 0 || size > 1000000) {
        std::cerr << "Недопустимый размер.\n";
        return 1;
    }
    try {
        List list;
        if (size > 0) std::cout << "Введите значения узлов: ";
        for (int i = 0; i < size; ++i) {
            int value;
            if (!(std::cin >> value)) {
                std::cerr << "Ошибка ввода узла.\n";
                return 1;  // Деструктор освободит уже созданные узлы.
            }
            list.append(value);
        }
        std::cout << "Список: ";
        list.print();
        // Два столбца: значение узла и индекс следующего узла.
        list.printMatrix();
        std::cout << "Какое значение удалить? ";
        int key;
        if (!(std::cin >> key)) {
            std::cerr << "Ошибка ввода ключа.\n";
            return 1;
        }
        std::cout << (list.eraseFirst(key) ? "Удалено.\n" : "Не найдено.\n");
        std::cout << "Итог: ";
        list.print();
    } catch (const std::bad_alloc&) {
        std::cerr << "Недостаточно памяти.\n";
        return 1;
    }
}
